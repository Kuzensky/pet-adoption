import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { errorMessage } from '../pets/api';
import { GlowField } from '../auth/AuthField';
import { NativeEmpty, NativePage, PillButton, Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text, typeScale } from '../../components/NativeTypography';
import { useTheme } from '../../lib/appearance';
import { teamApi, type JoinedShelter } from './team-api';

/** Redeem a shelter administrator's invitation code to join that shelter's team. */
export default function JoinShelterScreen() {
  const { c } = useTheme();
  const router = useRouter();
  const client = useQueryClient();
  const { user, refresh, demoDataEnabled } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState<JoinedShelter | null>(null);

  async function accept() {
    setBusy(true); setError('');
    try {
      const result = await teamApi.accept(code);
      // Reload memberships so the new shelter role appears everywhere.
      client.clear();
      await refresh();
      setJoined(result);
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  if (!user) return <NativePage header><NativeEmpty icon="user" title="Sign in first"
    body="Sign in with the account the shelter invited."><TextAction label="Sign in" href="/auth" /></NativeEmpty></NativePage>;
  if (demoDataEnabled) return <NativePage header><NativeEmpty icon="database" title="Project demo is on"
    body="Invitations join a real shelter team. Turn off the Project demo in Settings first."><TextAction label="Open Settings" href="/settings" /></NativeEmpty></NativePage>;
  if (user.isGuest) return <NativePage header><NativeEmpty icon="shield" title="Save your account first"
    body="Shelter staff need a saved account with an email, so your access can be recovered and audited.">
    <TextAction label="Save my account" href="/save-account" /></NativeEmpty></NativePage>;
  if (joined) return <NativePage header><NativeEmpty icon="check-circle" title={`Welcome to ${joined.organization_name}`}
    body={`You joined as ${joined.role === 'admin' ? 'an administrator' : 'staff'}. Your workspace is ready.`}>
    <TextAction label="Open shelter workspace" onPress={() => router.replace('/dashboard')} /></NativeEmpty></NativePage>;

  return <NativePage header contentContainerStyle={{ gap: 16 }}>
    <Surface style={{ gap: 14 }}>
      <Text style={typeScale.headline}>Enter your invitation code</Text>
      <Text style={[typeScale.subhead, { color: c.ink2 }]}>
        A shelter administrator gives you a code like ABCD-1234-EF56. It grants access only to their shelter.
      </Text>
      <GlowField icon="key" placeholder="Invitation code" value={code} onChangeText={setCode} autoCapitalize="characters"
        autoCorrect={false} maxLength={20} onSubmitEditing={() => void accept()} />
      {!!error && <Text accessibilityRole="alert" style={[typeScale.subhead, { color: c.danger }]}>{error}</Text>}
      <View>
        <PillButton tone="primary" label="Join shelter team" loading={busy} disabled={code.trim().length < 12}
          onPress={() => void accept()} />
      </View>
    </Surface>
    <Text style={[typeScale.footnote, { color: c.ink3, paddingHorizontal: 4 }]}>
      Joining is recorded for the shelter. You can leave a team by asking its administrator to remove your role.
    </Text>
  </NativePage>;
}
