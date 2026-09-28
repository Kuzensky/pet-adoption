import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { useAuth } from '../auth/provider';
import { errorMessage } from '../pets/api';
import { isDemo } from '../../lib/supabase';
import { colors, contactEmail, shelterName, space, useLayout } from '../../lib/theme';
import { Badge, Body, Button, Card, CardHeader, Heading, Notice, Page, SectionHeader } from '../../components/ui';
import NativeSettingsScreen from './NativeSettingsScreen';
import type { Role } from '../pets/types';

export default function SettingsScreen() {
  if (Platform.OS === 'ios') {
    // Keep the SwiftUI module out of the web runtime; @expo/ui is iOS-only here.
    const IosNativeSettingsScreen = require('./NativeSettingsScreen.ios').default as typeof NativeSettingsScreen;
    return <IosNativeSettingsScreen />;
  }
  if (Platform.OS !== 'web') return <NativeSettingsScreen />;
  return <WebSettingsScreen />;
}

function WebSettingsScreen() {
  const { user, session, signOut, projectRole, demoDataEnabled, setProjectRole, setDemoDataEnabled } = useAuth();
  const { isDesktop, reduceMotion } = useLayout();
  const router = useRouter();
  const [error, setError] = useState('');
  const verified = !!session?.user.email_confirmed_at;
  return <Page>
    <View style={{ gap: space.sm }}><Heading>Settings</Heading><Body>Your account, updates, and help in one place.</Body></View>
    {!!error && <Notice tone="error">{error}</Notice>}
    <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: space.xl, alignItems: 'flex-start' }}>
      <View style={{ flex: 1, width: isDesktop ? undefined : '100%', gap: space.xl }}>
        <Card>
          <CardHeader title="Account" />
          {user ? <>
            <Body><Body style={{ color: colors.ink, fontWeight: '700' }}>Name: </Body>{user.name}</Body>
            <Body><Body style={{ color: colors.ink, fontWeight: '700' }}>Email: </Body>{user.email || 'No email on file'}</Body>
            {!isDemo && <Body>Verification: {verified ? 'Verified' : 'Check your email to verify your account'}</Body>}
            <SectionHeader title="Approved roles" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{user.roles.map(role => <Badge key={role} value={role} />)}</View>
            {!isDemo && <Button href={{ pathname: '/auth', params: { mode: 'reset' } }} variant="secondary" icon="key-outline">Reset password</Button>}
            <Button href="/dashboard" variant="secondary" icon="grid-outline">Open workspace</Button>
            <Button variant="ghost" icon="log-out-outline" onPress={() => void signOut().then(() => router.replace('/')).catch(e => setError(errorMessage(e)))}>Sign out</Button>
          </> : <><Body>Sign in to view your account and private activity.</Body><Button href="/auth">Sign in</Button></>}
        </Card>
        {user && <Card>
          <CardHeader title="Project demo" />
          <Body>Switch workspaces locally without changing your real Supabase permissions.</Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {(['adopter', 'volunteer', 'staff', 'admin'] as Role[]).map(role => <Button key={role}
              variant={projectRole === role ? 'primary' : 'secondary'} small
              onPress={() => void setProjectRole(role)}>{role[0].toUpperCase()}{role.slice(1)}</Button>)}
          </View>
          <Button variant={demoDataEnabled ? 'secondary' : 'primary'} icon="server-outline"
            onPress={() => void setDemoDataEnabled(!demoDataEnabled)}>
            {demoDataEnabled ? 'Use live data' : 'Load demo data'}
          </Button>
          <Body style={{ fontSize: 12 }}>{demoDataEnabled
            ? 'The 11 sample pet profiles and local demo actions are active on this device.'
            : 'Live Supabase records are active.'}</Body>
        </Card>}
        <Card>
          <CardHeader title="Appearance and accessibility" />
          <Body>The app uses a high-contrast light theme. Reduced motion {reduceMotion ? 'is enabled' : 'follows your device setting'}.</Body>
          <Body>Text sizing and screen reader preferences follow your device.</Body>
        </Card>
      </View>
      <View style={{ flex: 1, width: isDesktop ? undefined : '100%', gap: space.xl }}>
        <Card><CardHeader title="Updates" /><Body>Application decisions, private report updates, and role changes are in Activity.</Body>
          <Button href="/activity" variant="secondary" icon="notifications-outline">Open Activity</Button></Card>
        <Card><CardHeader title="Help and privacy" />
          <Button href="/about" variant="secondary">How it works</Button>
          <Button href="/volunteer" variant="secondary">Volunteering</Button>
          <Button href="/privacy" variant="secondary">Privacy</Button>
          <Button href={`mailto:${contactEmail}`} variant="ghost" icon="mail-outline">Contact the shelter</Button>
          <Notice tone="attention">PawLink reports are not an emergency service. For immediate danger, contact local emergency or animal welfare services.</Notice>
        </Card>
        <Card><CardHeader title="About PawLink" /><Body>{shelterName}</Body><Body>Version {Constants.expoConfig?.version || '1.0.0'}</Body></Card>
      </View>
    </View>
  </Page>;
}
