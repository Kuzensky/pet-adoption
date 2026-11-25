import { useState } from 'react';
import { Image, ScrollView, View, useWindowDimensions } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { useAuth } from '../auth/provider';
import { PillButton } from '../../components/NativeUI';
import { DisplayText, NativeText as Text } from '../../components/NativeTypography';
import { rise } from '../../components/motion';
import { Aura } from '../../components/Aura';
import { useTheme } from '../../lib/appearance';
import { errorMessage } from '../pets/api';
import { safeDestination } from './profile';

export default function WelcomeScreen() {
  const { continueAsGuest } = useAuth();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const destination = safeDestination(next);
  async function guest() {
    setBusy(true); setError('');
    try {
      await continueAsGuest();
      router.replace({ pathname: '/profile-setup', params: { next: destination } });
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Stack.Screen options={{ headerShown: false }} />
    <Aura height={height * 0.66} placement="center" />
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 24,
      paddingBottom: Math.max(insets.bottom + 12, 28), gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <Animated.View entering={rise(0)} style={{ flex: 1, minHeight: 280, justifyContent: 'center' }}>
        <Image source={require('../../../assets/onboarding/welcome-home.png')} resizeMode="contain"
          accessibilityLabel="PawLink dog and cat mascots celebrating in front of a welcoming home"
          style={{ width: '100%', height: 280 }} />
      </Animated.View>
      <Animated.View entering={rise(1)} style={{ alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <DisplayText accessibilityRole="header" style={{ fontSize: 32, lineHeight: 38, textAlign: 'center' }}>Let’s get started</DisplayText>
        <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 320 }}>
          Meet pets, talk with their shelters, and follow your adoption journey.
        </Text>
      </Animated.View>
      <Animated.View entering={rise(2)} style={{ gap: 12 }}>
        <PillButton label="Create account" disabled={busy} href={{ pathname: '/auth', params: { mode: 'register', next: destination } }} />
        <PillButton label="Continue as guest" tone="soft" loading={busy} onPress={() => void guest()} />
        {!!error && <Text accessibilityRole="alert" style={{ color: c.danger, textAlign: 'center' }}>{error}</Text>}
        <PillButton label="Already have an account? Log in" tone="clear" disabled={busy}
          href={{ pathname: '/auth', params: { next: destination } }} />
        <Text style={{ color: c.ink3, fontSize: 12, lineHeight: 17, textAlign: 'center' }}>
          Guests get every adoption feature after a short profile. Add a login later to keep your journey; an unlinked guest profile can’t be recovered after signing out or clearing app data.
        </Text>
      </Animated.View>
    </ScrollView>
  </View>;
}
