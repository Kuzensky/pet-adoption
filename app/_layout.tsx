import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { AuthProvider } from '../src/modules/auth/provider';
import { Header } from '../src/components/Header';
import { colors, displayFontName } from '../src/lib/theme';
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30000, retry: 1, refetchOnWindowFocus: true },
    mutations: { retry: 0 },
  },
});
// Routes that render the dashboard workspace supply their own sidebar and top
// bar, so the public header would be duplicate chrome there.
function Chrome() {
  const path = usePathname();
  const workspace = path === '/dashboard' || path.startsWith('/staff/');
  return (
    <>
      {!workspace && <Header />}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.surfaceAlt },
          animation: 'fade',
        }}
      />
    </>
  );
}
export default function RootLayout() {
  // The display face is only used by the hero headline and the wordmark, so a
  // load failure degrades to the fallback stack rather than blocking the app.
  const [fontsLoaded, fontError] = useFonts({
    [displayFontName]: require('../assets/fonts/ArchivoBlack-Regular.ttf'),
  });
  useEffect(() => {
    if (
      Platform.OS === 'web' &&
      !__DEV__ &&
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator
    )
      void navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  if (!fontsLoaded && !fontError) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SafeAreaProvider>
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
            <StatusBar style="dark" />
            <Chrome />
          </SafeAreaView>
        </SafeAreaProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
