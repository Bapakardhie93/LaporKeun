import { router, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppErrorBoundary } from '@/components/AppErrorBoundary';
import { PerformanceProfiler } from '@/components/PerformanceProfiler';
import { colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import {
  addNotificationResponseListener,
  clearLastNotificationResponse,
  getInitialNotificationUrl,
} from '@/services/notifications';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <PerformanceProfiler id="LaporKeun">
        <AppErrorBoundary>
          <AuthProvider>
            <NotificationGate />
            <AuthGate />
          </AuthProvider>
        </AppErrorBoundary>
      </PerformanceProfiler>
    </SafeAreaProvider>
  );
}

function NotificationGate() {
  useEffect(() => {
    const navigate = (url: string) => {
      if (
        url !== '/' &&
        !url.startsWith('/my-reports') &&
        !url.startsWith('/staff')
      )
        return;
      router.push(url as never);
      clearLastNotificationResponse();
    };
    const initialUrl = getInitialNotificationUrl();
    const timer = initialUrl ? setTimeout(() => navigate(initialUrl), 0) : null;
    const subscription = addNotificationResponseListener(navigate);
    return () => {
      if (timer) clearTimeout(timer);
      subscription.remove();
    };
  }, []);
  return null;
}

function AuthGate() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const onLoginScreen = segments[0] === 'login';
  const onResetPasswordScreen = segments[0] === 'reset-password';
  const onPublicScreen = onLoginScreen || onResetPasswordScreen;

  useEffect(() => {
    if (loading) return;
    if (!session && !onPublicScreen) router.replace('/login');
    if (session && onLoginScreen) router.replace('/');
  }, [loading, onLoginScreen, onPublicScreen, session]);

  if (loading || (!session && !onPublicScreen)) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.green} />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
