import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider } from '../src/modules/auth/provider';
import { Header } from '../src/components/Header';
import { colors } from '../src/lib/theme';
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30000, retry: 1, refetchOnWindowFocus: true },
    mutations: { retry: 0 },
  },
});
export default function RootLayout() {
  useEffect(() => {
    if (
      Platform.OS === 'web' &&
      !__DEV__ &&
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator
    )
      void navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SafeAreaProvider>
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
            <StatusBar style="dark" />
            <Header />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: 'fade',
              }}
            />
          </SafeAreaView>
        </SafeAreaProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
