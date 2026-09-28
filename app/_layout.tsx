import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { Stack, type NativeStackHeaderItem, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { AuthProvider } from '../src/modules/auth/provider';
import { Header } from '../src/components/Header';
import { Dock } from '../src/components/Dock';
import { nativeColors } from '../src/components/NativeUI';
import { OnboardingProvider, useOnboarding } from '../src/modules/onboarding/state';
import { colors, displayFontName } from '../src/lib/theme';
import { ToastProvider } from '../src/components/ToastProvider';
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30000, retry: 1, refetchOnWindowFocus: true },
    mutations: { retry: 0 },
  },
});
const noBackRoutes = new Set(['(tabs)', 'intro', 'onboarding', 'dashboard', 'staff/listings/[id]']);
// Routes that render the dashboard workspace supply their own sidebar and top
// bar, so the public header would be duplicate chrome there.
function Chrome() {
  const path = usePathname();
  const router = useRouter();
  const blurTarget = useRef<View>(null);
  const introShown = useRef(false);
  const { ready } = useOnboarding();
  const workspace = path === '/dashboard' || path.startsWith('/staff/');
  const nativeTab = Platform.OS !== 'web' && (
    ['/', '/pets', '/activity'].includes(path) || (Platform.OS === 'ios' && path === '/report')
  );
  useEffect(() => {
    // A cold launch at Home plays the brand animation. Deep links keep their destination.
    if (Platform.OS === 'web' || !ready || path !== '/' || introShown.current) return;
    introShown.current = true;
    router.replace('/intro');
  }, [ready, path, router]);
  return (
    <View style={{ flex: 1, opacity: Platform.OS !== 'web' && path === '/' && !introShown.current ? 0 : 1 }}>
      <BlurTargetView ref={blurTarget} style={{ flex: 1 }}>
        {!workspace && path !== '/intro' && path !== '/onboarding' && !nativeTab && Platform.OS !== 'ios' && <Header />}
        <Stack
          screenOptions={({ route, navigation }) => ({
            headerShown: Platform.OS === 'ios',
            headerBackButtonDisplayMode: 'minimal',
            headerBackVisible: false,
            headerShadowVisible: false,
            headerStyle: { backgroundColor: nativeColors.canvas },
            headerTintColor: '#111111',
            contentStyle: { backgroundColor: Platform.OS === 'web' ? colors.surfaceAlt : nativeColors.canvas },
            animation: Platform.OS === 'ios' ? 'default' : 'fade',
            ...(Platform.OS === 'ios' && !noBackRoutes.has(route.name) ? {
              // SDK 57's automatic back item is absent when a deep link makes
              // this the first stack screen. Keep a native toolbar action visible.
              unstable_headerLeftItems: (): NativeStackHeaderItem[] => [{
                type: 'button',
                label: '',
                accessibilityLabel: 'Go back',
                icon: { type: 'sfSymbol', name: 'chevron.left' },
                identifier: 'pawlink.navigation.back',
                sharesBackground: false,
                tintColor: '#111111',
                onPress: () => navigation.canGoBack() ? navigation.goBack() : router.replace('/'),
              }],
            } : {}),
          })}
        >
          <Stack.Screen name="(tabs)" options={{ title: 'PawLink', headerShown: Platform.OS === 'ios', headerBackVisible: false }} />
          <Stack.Screen name="report" options={{ title: 'Report an animal' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="profile" options={{ title: 'Account' }} />
          <Stack.Screen name="pets/[id]/index" options={{ title: 'Pet profile' }} />
          <Stack.Screen name="pets/[id]/apply" options={{ title: 'Apply to adopt' }} />
          <Stack.Screen name="about" options={{ title: 'How it works' }} />
          <Stack.Screen name="volunteer" options={{ title: 'Volunteer' }} />
          <Stack.Screen name="privacy" options={{ title: 'Privacy' }} />
          <Stack.Screen name="auth/index" options={{ title: 'Account', headerShown: false }} />
          <Stack.Screen name="intro" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen name="dashboard" options={{ headerShown: false }} />
          <Stack.Screen name="staff/listings/[id]" options={{ headerShown: false }} />
        </Stack>
      </BlurTargetView>
      {!workspace && <Dock blurTarget={blurTarget} />}
    </View>
  );
}
export default function RootLayout() {
  // Web keeps the landing display face; the native app uses its own typography.
  const [fontsLoaded, fontError] = useFonts(Platform.OS === 'web' ? {
    [displayFontName]: require('../assets/fonts/ArchivoBlack-Regular.ttf'),
  } : {
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold,
    BricolageGrotesque_800ExtraBold,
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
        <OnboardingProvider>
          <SafeAreaProvider>
            <SafeAreaView edges={Platform.OS === 'ios' ? ['left', 'right'] : undefined}
              style={{ flex: 1, backgroundColor: Platform.OS === 'web' ? colors.surface : nativeColors.canvas }}>
              <StatusBar style="dark" />
              <ToastProvider><Chrome /></ToastProvider>
            </SafeAreaView>
          </SafeAreaProvider>
        </OnboardingProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
