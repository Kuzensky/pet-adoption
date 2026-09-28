import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { createWebAuthStorage } from './web-auth-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
// Missing credentials retain a safe offline fallback for development. Project
// demo controls for signed-in users live in Settings and do not depend on env.
export const isDemo = !url && !key;
if (!isDemo && (!url || !key)) throw new Error('Set both Supabase environment variables.');
const webStorage = createWebAuthStorage(
  () => (typeof window !== 'undefined' ? window.localStorage : undefined),
  () => (typeof window !== 'undefined' ? window.sessionStorage : undefined),
);
const storage = {
  async getItem(name: string) {
    if (Platform.OS === 'web') return webStorage.getItem(name);
    const count = Number(await SecureStore.getItemAsync(`${name}.count`));
    if (!count) return null;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${name}.${i}`)),
    );
    return parts.some((p) => p === null) ? null : parts.join('');
  },
  async setItem(name: string, value: string) {
    if (Platform.OS === 'web') return webStorage.setItem(name, value);
    const oldCount = Number(await SecureStore.getItemAsync(`${name}.count`));
    const parts = value.match(/.{1,1800}/gs) ?? [];
    for (let i = 0; i < parts.length; i++) await SecureStore.setItemAsync(`${name}.${i}`, parts[i]);
    await SecureStore.setItemAsync(`${name}.count`, String(parts.length));
    for (let i = parts.length; i < oldCount; i++) await SecureStore.deleteItemAsync(`${name}.${i}`);
  },
  async removeItem(name: string) {
    if (Platform.OS === 'web') return webStorage.removeItem(name);
    const count = Number(await SecureStore.getItemAsync(`${name}.count`));
    await SecureStore.deleteItemAsync(`${name}.count`);
    await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.deleteItemAsync(`${name}.${i}`)),
    );
  },
};
export const supabase = !isDemo
  ? createClient<Database>(url!, key!, {
      auth: {
        storage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
      },
    })
  : null;
if (Platform.OS !== 'web' && supabase) {
  AppState.addEventListener('change', (state) =>
    state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh(),
  );
}
export function requireClient() {
  if (!supabase) throw new Error('This action requires a connected Supabase project.');
  return supabase;
}

let oauthSettings: Promise<Record<string, boolean>> | null = null;

/** Check GoTrue's public provider settings before opening an OAuth browser. */
export async function oauthProviderEnabled(provider: 'google' | 'apple') {
  if (!url || !key) return false;
  oauthSettings ??= fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    .then(async response => {
      if (!response.ok) throw new Error('Authentication settings are unavailable.');
      const settings = await response.json() as { external?: Record<string, boolean> };
      return settings.external ?? {};
    })
    .catch(error => {
      oauthSettings = null;
      throw error;
    });
  return (await oauthSettings)[provider] === true;
}
