import { AppState, Platform } from 'react-native';
import * as Linking from 'expo-linking';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  hasSupabaseConfig,
  getAuthRedirectUrl,
  supabase,
  supabaseConfigError,
} from '@/services/supabase';
import { registerForPushNotificationsAsync } from '@/services/notifications';
import { savePushToken } from '@/services/pushTokens';

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  updateProfile: (fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const linkingUrl = Linking.useURL();

  useEffect(() => {
    let mounted = true;
    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) console.warn('Supabase session check failed:', error.message);
        setSession(data.session);
      })
      .catch((error) => {
        if (mounted) console.warn('Supabase session check failed:', error);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    const appStateSubscription = AppState.addEventListener(
      'change',
      (state) => {
        if (state === 'active') supabase.auth.startAutoRefresh();
        else supabase.auth.stopAutoRefresh();
      },
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
      appStateSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!linkingUrl || !/(?:login|reset-password)/.test(linkingUrl)) return;
    let cancelled = false;
    const processCallback = async () => {
      try {
        const [beforeHash, hash = ''] = linkingUrl.split('#');
        const query = beforeHash.split('?')[1] ?? '';
        const queryParams = new URLSearchParams(query);
        const hashParams = new URLSearchParams(hash);
        const code = queryParams.get('code');
        if (code) {
          await supabase.auth.exchangeCodeForSession(code);
        } else {
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          if (accessToken && refreshToken) {
            await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
          }
        }
      } catch (error) {
        if (!cancelled)
          console.warn('Auth callback could not be processed:', error);
      }
    };
    void processCallback();
    return () => {
      cancelled = true;
    };
  }, [linkingUrl]);

  useEffect(() => {
    if (!session || !hasSupabaseConfig || Platform.OS === 'web') return;
    let active = true;
    void registerForPushNotificationsAsync()
      .then((token) => {
        if (active && token) return savePushToken(token);
        return undefined;
      })
      .catch((error) => {
        console.warn(
          'Push notification registration skipped:',
          error instanceof Error ? error.message : error,
        );
      });
    return () => {
      active = false;
    };
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      async signIn(email, password) {
        if (!hasSupabaseConfig) throw supabaseConfigError();
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });
        if (error) throw error;
      },
      async signUp(email, password, fullName) {
        if (!hasSupabaseConfig) throw supabaseConfigError();
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: getAuthRedirectUrl('login'),
          },
        });
        if (error) throw error;
        return { needsEmailConfirmation: !data.session };
      },
      async requestPasswordReset(email) {
        if (!hasSupabaseConfig) throw supabaseConfigError();
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim().toLowerCase(),
          { redirectTo: getAuthRedirectUrl('reset-password') },
        );
        if (error) throw error;
      },
      async updatePassword(password) {
        if (!hasSupabaseConfig) throw supabaseConfigError();
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
      },
      async updateProfile(fullName) {
        if (!hasSupabaseConfig) throw supabaseConfigError();
        const { error } = await supabase.auth.updateUser({
          data: { full_name: fullName.trim() },
        });
        if (error) throw error;
      },
      async signOut() {
        if (!hasSupabaseConfig) throw supabaseConfigError();
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      },
    }),
    [loading, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return context;
}
