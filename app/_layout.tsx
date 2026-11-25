import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { Stack, type NativeStackHeaderItem, useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { AuthProvider, useAuth } from '../src/modules/auth/provider';
import { usePersonalProfile } from '../src/modules/onboarding/usePersonalProfile';
import { safeDestination } from '../src/modules/onboarding/profile';
import { Header } from '../src/components/Header';
/** Top-level tab routes; they use the system tab bar instead of a back header. */
const dockPaths = ['/', '/chat', '/activity', '/pets'];
import { AppearanceProvider, useTheme } from '../src/lib/appearance';
import { liquidGlass } from '../src/components/glass';
import { OnboardingProvider, useOnboarding } from '../src/modules/onboarding/state';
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
  const introShown = useRef(false);
  const { ready, complete } = useOnboarding();
  const { user, loading } = useAuth();
  const profile = usePersonalProfile();
  const params = useGlobalSearchParams<{ next?: string; edit?: string; mode?: string }>();
  const { c, dark } = useTheme();
  const workspace = path === '/dashboard' || path.startsWith('/staff/');
  // Top-level screens use the floating pill navigation instead of a back header.
  const topLevel = dockPaths.includes(path);
  useEffect(() => {
    if (!ready || loading || path === '/intro' || path === '/privacy' || path === '/auth/callback') return;
    if (path === '/' && !introShown.current) {
      introShown.current = true;
      router.replace('/intro');
      return;
    }
    const next = safeDestination(params.next || path);
    if (!complete) {
      if (path !== '/onboarding') router.replace({ pathname: '/onboarding', params: { next } });
      return;
    }
    if (!user) {
      if (path !== '/auth' && path !== '/welcome') router.replace({ pathname: '/welcome', params: { next } });
      return;
    }
    if(path==='/auth'&&user.isGuest){router.replace('/save-account');return;}
    if(path==='/save-account'||path==='/merge-account')return;
    if(user.mergedInto){router.replace('/merge-account');return;}
    // Password recovery must remain available even for incomplete profiles.
    if (path === '/auth' && ['password','reset'].includes(params.mode || '')) return;
    if (profile.isPending) return;
    if (!profile.data?.completed_at || profile.error) {
      if (path !== '/profile-setup') router.replace({ pathname: '/profile-setup', params: { next } });
    } else if (path === '/welcome' || path === '/auth' || path === '/onboarding'
      || (path === '/profile-setup' && params.edit !== '1')) {
      router.replace(next as import('expo-router').Href);
    }
  }, [ready, complete, loading, user?.id, user?.mergedInto, profile.isPending, profile.data?.completed_at, profile.error,
    path, params.next, params.mode, params.edit, router]);
  return (
    <View style={{ flex: 1, opacity: path === '/' && !introShown.current ? 0 : 1 }}>
      <View style={{ flex: 1 }}>
        {!workspace && path !== '/intro' && path !== '/onboarding' && !topLevel && Platform.OS !== 'ios' && <Header />}
        <Stack
          screenOptions={({ route, navigation }) => ({
            headerShown: Platform.OS === 'ios',
            headerBackButtonDisplayMode: 'minimal',
            headerBackVisible: false,
            headerShadowVisible: false,
            // Content scrolls under a see-through bar: iOS 26 draws its native soft
            // scroll-edge blur there (bar buttons become Liquid Glass); older iOS
            // gets the classic blurred bar instead.
            headerTransparent: Platform.OS === 'ios',
            headerStyle: { backgroundColor: 'transparent' },
            ...(Platform.OS === 'ios' ? liquidGlass
              ? { scrollEdgeEffects: { top: 'soft', bottom: 'hidden', left: 'hidden', right: 'hidden' } as const }
              : { headerBlurEffect: dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight' } as const : {}),
            headerTintColor: c.ink,
            headerTitleStyle: { color: c.ink, fontFamily: 'PlusJakartaSans_700Bold' },
            contentStyle: { backgroundColor: c.bg },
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
                tintColor: c.ink,
                onPress: () => navigation.canGoBack() ? navigation.goBack() : router.replace('/'),
              }],
            } : {}),
          })}
        >
          {/* Tab screens draw their own titles; the floating navigation replaces a header. */}
          <Stack.Screen name="(tabs)" options={{ title: 'PawLink', headerShown: false }} />
          <Stack.Screen name="report" options={{ title: 'Report an animal' }} />
          <Stack.Screen name="rescues/[id]" options={{ title: 'Private rescue report' }} />
          <Stack.Screen name="assignments/[id]" options={{ title: 'Rescue assignment' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="saved-pets" options={{ title: 'Saved pets' }} />
          <Stack.Screen name="profile" options={{ title: 'Profile' }} />
          <Stack.Screen name="save-account" options={{ title: 'Login and recovery' }} />
          <Stack.Screen name="merge-account" options={{ title: 'Combine accounts' }} />
          <Stack.Screen name="applications/[id]" options={{ title: 'Adoption journey' }} />
          <Stack.Screen name="pets/[id]/index" options={{ title: 'Pet profile' }} />
          <Stack.Screen name="pets/[id]/apply" options={{ title: 'Apply to adopt' }} />
          <Stack.Screen name="about" options={{ title: 'How it works' }} />
          <Stack.Screen name="shelters/index" options={{ title: 'Shelters' }} />
          <Stack.Screen name="shelters/[id]" options={{ title: 'Shelter' }} />
          <Stack.Screen name="volunteer" options={{ title: 'Volunteer' }} />
          <Stack.Screen name="volunteer-requests/[id]" options={{ title: 'Volunteer request' }} />
          <Stack.Screen name="privacy" options={{ title: 'Privacy' }} />
          <Stack.Screen name="auth/index" options={{ title: 'Account', headerShown: false }} />
          <Stack.Screen name="intro" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
          <Stack.Screen name="profile-setup" options={{ headerShown: false }} />
          <Stack.Screen name="dashboard" options={{ headerShown: false }} />
          <Stack.Screen name="staff/listings/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="staff/shelter" options={{ title: 'Shelter profile' }} />
          <Stack.Screen name="join-shelter" options={{ title: 'Join a shelter team' }} />
        </Stack>
      </View>
    </View>
  );
}
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    // Inter for reading text and controls; Plus Jakarta Sans for headings and numbers.
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
  });
  if (!fontsLoaded && !fontError) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <AppearanceProvider>
        <AuthProvider>
          <OnboardingProvider>
            <SafeAreaProvider>
              <ThemedRoot />
            </SafeAreaProvider>
          </OnboardingProvider>
        </AuthProvider>
      </AppearanceProvider>
    </QueryClientProvider>
  );
}

function ThemedRoot() {
  const { c, dark } = useTheme();
  return <SafeAreaView edges={Platform.OS === 'ios' ? ['left', 'right'] : undefined}
    style={{ flex: 1, backgroundColor: c.bg }}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <ToastProvider><Chrome /></ToastProvider>
  </SafeAreaView>;
}
