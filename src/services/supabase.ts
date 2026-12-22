import 'react-native-url-polyfill/auto';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const hasSupabaseConfig = Boolean(supabaseUrl && supabasePublishableKey);

export function getAuthRedirectUrl(path: 'login' | 'reset-password') {
  const configuredBase = process.env.EXPO_PUBLIC_AUTH_REDIRECT_BASE_URL?.replace(
    /\/$/,
    '',
  );
  return configuredBase ? `${configuredBase}/${path}` : Linking.createURL(path);
}

const SECURE_CHUNK_SIZE = 1500;
const chunkManifestKey = (key: string) => `${key}.__laporkeun_chunks`;
const chunkKey = (key: string, generation: string, index: number) =>
  `${key}.__laporkeun_${generation}_${index}`;

/** Supabase's storage adapter backed by SecureStore on native platforms.
 * Values are chunked because iOS Keychain implementations can reject large
 * values. The browser uses localStorage because SecureStore is native-only.
 */
export const authStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') return null;
      return window.localStorage.getItem(key);
    }
    const manifest = await SecureStore.getItemAsync(chunkManifestKey(key));
    if (!manifest) return SecureStore.getItemAsync(key);
    let parsed: { generation: string; count: number };
    try {
      parsed = JSON.parse(manifest) as { generation: string; count: number };
    } catch {
      return null;
    }
    const { generation, count } = parsed;
    if (!Number.isInteger(count) || count < 1 || count > 32) return null;
    const chunks = await Promise.all(
      Array.from({ length: count }, (_, index) =>
        SecureStore.getItemAsync(chunkKey(key, generation, index)),
      ),
    );
    return chunks.every((chunk) => chunk !== null)
      ? chunks.join('')
      : null;
  },
  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.setItem(key, value);
      return;
    }
    const previousManifest = await SecureStore.getItemAsync(chunkManifestKey(key));
    let previous: { generation: string; count: number } | null = null;
    if (previousManifest) {
      try {
        const candidate = JSON.parse(previousManifest) as {
          generation: string;
          count: number;
        };
        if (candidate.generation && Number.isInteger(candidate.count))
          previous = candidate;
      } catch {
        previous = null;
      }
    }
    const generation = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const chunks = value.match(new RegExp(`.{1,${SECURE_CHUNK_SIZE}}`, 'gs')) ?? [
      '',
    ];
    await Promise.all(
      chunks.map((chunk, index) =>
        SecureStore.setItemAsync(chunkKey(key, generation, index), chunk),
      ),
    );
    await SecureStore.setItemAsync(
      chunkManifestKey(key),
      JSON.stringify({ generation, count: chunks.length }),
    );
    await SecureStore.deleteItemAsync(key);
    if (previous && previous.generation !== generation) {
      await Promise.all(
        Array.from({ length: previous.count }, (_, index) =>
          SecureStore.deleteItemAsync(chunkKey(key, previous.generation, index)),
        ),
      );
    }
  },
  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.localStorage.removeItem(key);
      return;
    }
    const manifest = await SecureStore.getItemAsync(chunkManifestKey(key));
    let parsed: { generation: string; count: number } | null = null;
    if (manifest) {
      try {
        parsed = JSON.parse(manifest) as { generation: string; count: number };
      } catch {
        parsed = null;
      }
    }
    await SecureStore.deleteItemAsync(key);
    await SecureStore.deleteItemAsync(chunkManifestKey(key));
    if (parsed && Number.isInteger(parsed.count) && parsed.count > 0 && parsed.count < 32) {
      await Promise.all(
        Array.from({ length: parsed.count }, (_, index) =>
          SecureStore.deleteItemAsync(chunkKey(key, parsed.generation, index)),
        ),
      );
    }
  },
};

// Keep the app renderable when someone forgets local env setup; auth actions
// return a clear configuration error instead of crashing the entire router.
export const supabase = createClient(
  supabaseUrl ?? 'https://missing-project.supabase.co',
  supabasePublishableKey ?? 'missing-publishable-key',
  {
    auth: {
      storage: authStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  },
);

export function supabaseConfigError() {
  return new Error(
    'Konfigurasi Supabase belum tersedia. Isi EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.',
  );
}
