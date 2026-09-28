import { useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { Button, Form, Host, Section, Text } from '@expo/ui/swift-ui';
import { foregroundStyle, listStyle, scrollContentBackground } from '@expo/ui/swift-ui/modifiers';
import { useAuth } from '../auth/provider';
import { errorMessage } from '../pets/api';
import { isDemo } from '../../lib/supabase';
import { contactEmail, shelterName } from '../../lib/theme';
import { useToast } from '../../components/ToastProvider';
import { useOnboarding } from '../onboarding/state';
import { contributors, normalizeDisplayName } from './account';
import type { Role } from '../pets/types';

const secondary = '#48505D';

export default function NativeSettingsScreen() {
  const { user, signOut, updateName, projectRole, demoDataEnabled, setProjectRole, setDemoDataEnabled } = useAuth();
  const { reset } = useOnboarding();
  const router = useRouter();
  const { showToast } = useToast();
  const [error, setError] = useState('');

  const confirmSignOut = () => Alert.alert('Sign out of PawLink?', 'You can sign back in whenever you need to.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Sign out', style: 'destructive', onPress: () => void signOut()
      .then(() => { showToast({ title: 'Signed out' }); router.replace({ pathname: '/auth', params: { next: '/' } }); })
      .catch(e => { setError(errorMessage(e)); showToast({ title: 'Could not sign out', message: errorMessage(e), tone: 'error' }); }) },
  ]);
  const changeName = () => Alert.prompt('Change name', 'This name appears on your PawLink account.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Save', onPress: (value?: string) => void (async () => {
      try {
        const name = normalizeDisplayName(value || '');
        await updateName(name);
        setError('');
        showToast({ title: 'Name updated', message: `Your name is now ${name}.` });
      } catch (e) {
        const message = errorMessage(e);
        setError(message);
        showToast({ title: 'Could not update name', message, tone: 'error' });
      }
    })() },
  ], 'plain-text', user?.name || '', 'default');
  const eraseDeviceData = () => Alert.alert(
    'Erase all PawLink data on this device?',
    'This resets onboarding and removes your saved session from this device. Applications and reports already sent to the shelter stay in its records.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Erase all data', style: 'destructive', onPress: () => void (async () => {
        try {
          await signOut();
          await reset();
          showToast({ title: 'Device data erased', message: 'PawLink has been reset on this device.' });
          router.replace('/intro');
        } catch (e) {
          const message = errorMessage(e);
          setError(message);
          showToast({ title: 'Could not erase data', message, tone: 'error' });
        }
      })() },
    ],
  );

  return <Host style={{ flex: 1, backgroundColor: '#FFFFFF' }} useViewportSizeMeasurement>
    <Form modifiers={[listStyle('insetGrouped'), scrollContentBackground('hidden')]}>
      <Section title="Account">
        {user ? <>
          <Text>{user.name}</Text>
          <Text modifiers={[foregroundStyle(secondary)]}>{user.email}</Text>
          <Button label="Change name" systemImage="pencil" onPress={changeName} />
          <Button label="Shelter workspace" systemImage="square.grid.2x2" onPress={() => router.push('/dashboard')} />
          {!isDemo && <Button label="Reset password" systemImage="key" onPress={() => router.push({ pathname: '/auth', params: { mode: 'reset' } })} />}
          {!!error && <Text modifiers={[foregroundStyle('#B83232')]}>{error}</Text>}
        </> : <Button label="Sign in" systemImage="person.crop.circle" onPress={() => router.push('/auth')} />}
      </Section>

      {user && <Section title="Project demo" footer={<Text>Role previews and sample data stay on this device and do not change Supabase permissions.</Text>}>
        {(['adopter', 'volunteer', 'staff', 'admin'] as Role[]).map(role => <Button key={role}
          label={`${projectRole === role ? '✓ ' : ''}${role[0].toUpperCase()}${role.slice(1)}`}
          systemImage="person.badge.key" onPress={() => void setProjectRole(role).then(() =>
            showToast({ title: `${role[0].toUpperCase()}${role.slice(1)} view active` }))} />)}
        <Button label={demoDataEnabled ? 'Use live data' : 'Load demo data'}
          systemImage={demoDataEnabled ? 'externaldrive' : 'shippingbox'} onPress={() => void setDemoDataEnabled(!demoDataEnabled).then(() =>
            showToast({ title: demoDataEnabled ? 'Live data restored' : 'Demo data loaded' }))} />
      </Section>}

      <Section title="Updates" footer={<Text>Application decisions and private report updates appear in Activity.</Text>}>
        <Button label="Activity" systemImage="bell" onPress={() => router.navigate('/activity')} />
      </Section>

      <Section title="Help and privacy">
        <Button label="How it works" systemImage="questionmark.circle" onPress={() => router.push('/about')} />
        <Button label="Volunteering" systemImage="hand.raised" onPress={() => router.push('/volunteer')} />
        <Button label="Privacy" systemImage="lock.shield" onPress={() => router.push('/privacy')} />
        <Button label="Contact the shelter" systemImage="envelope" onPress={() => void Linking.openURL(`mailto:${contactEmail}`).catch(() =>
          Alert.alert('Mail is unavailable', `You can contact us at ${contactEmail}.`))} />
      </Section>

      <Section title="Device" footer={<Text>Text size, VoiceOver, and motion settings follow your iPhone.</Text>}>
        <Button label="Open iPhone settings" systemImage="gearshape" onPress={() => void Linking.openSettings().catch(() =>
          Alert.alert('Could not open Settings', 'Open Settings on your iPhone to manage PawLink permissions.'))} />
      </Section>

      <Section title="About PawLink">
        <Text>{shelterName}</Text>
        <Text modifiers={[foregroundStyle(secondary)]}>Version {Constants.expoConfig?.version || '1.0.0'}</Text>
        <Text>Contributors</Text>
        {contributors.map(name => <Text key={name} modifiers={[foregroundStyle(secondary)]}>{name}</Text>)}
      </Section>

      <Section title="Data and session" footer={<Text>Erasing device data does not remove records already submitted to the shelter.</Text>}>
        {user && <Button label="Log out" systemImage="rectangle.portrait.and.arrow.right" role="destructive" onPress={confirmSignOut} />}
        <Button label="Erase all data" systemImage="trash" role="destructive" onPress={eraseDeviceData} />
      </Section>
    </Form>
  </Host>;
}
