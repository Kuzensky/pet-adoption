import { useState } from 'react';
import { View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../auth/provider';
import { NativePage, NativeTitle, PillButton } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { PawLinkMark } from '../../components/PawLinkMark';
import { useTheme } from '../../lib/appearance';
import { errorMessage } from '../pets/api';
import { safeDestination } from './profile';

export default function WelcomeScreen() {
  const { continueAsGuest } = useAuth();
  const { c } = useTheme();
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
  return <NativePage safeTop contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingBottom: 40 }}>
    <Stack.Screen options={{ headerShown: false }} />
    <View style={{ alignItems: 'center', paddingBottom: 16 }}><PawLinkMark size={120} /></View>
    <NativeTitle title="Find your next companion." eyebrow="WELCOME TO PAWLINK" />
    <Text style={{ color: c.ink2, fontSize: 16, lineHeight: 24 }}>Meet pets, talk with their shelters, and follow your adoption journey.</Text>
    <PillButton label="Create account" disabled={busy} href={{ pathname: '/auth', params: { mode: 'register', next: destination } }} />
    <PillButton label="Continue as guest" tone="secondary" loading={busy} onPress={() => void guest()} />
    <Text style={{ color: c.ink2, lineHeight: 21 }}>Guests get the same adoption features after completing a profile. Add a login later to recover your journey on another device. An unlinked guest session cannot be recovered after signing out or clearing app data.</Text>
    {!!error && <Text accessibilityRole="alert" style={{ color: c.danger }}>{error}</Text>}
    <PillButton label="Already have an account? Log in" tone="ghost" disabled={busy}
      href={{ pathname: '/auth', params: { next: destination } }} />
  </NativePage>;
}
