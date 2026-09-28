import { useState } from 'react';
import { Alert, Linking, Platform, Pressable, TextInput, View } from 'react-native';
import { Link, useRouter, type Href } from 'expo-router';
import Constants from 'expo-constants';
import { useAuth } from '../auth/provider';
import { errorMessage } from '../pets/api';
import { isDemo } from '../../lib/supabase';
import { contactEmail, colors, shelterName, useLayout } from '../../lib/theme';
import { NativePage, NativeSectionTitle, NativeTitle, nativeColors } from '../../components/NativeUI';
import { Icon } from '../../components/ui';
import { NativeText as Text } from '../../components/NativeTypography';
import { useToast } from '../../components/ToastProvider';
import { useOnboarding } from '../onboarding/state';
import { contributors, normalizeDisplayName } from './account';
import type { Role } from '../pets/types';

function SettingsRow({ href, icon, title, subtitle }: { href: Href; icon: React.ComponentProps<typeof Icon>['name']; title: string; subtitle?: string }) {
  return <Link href={href} asChild><Pressable accessibilityRole="link" style={{ minHeight: 62, flexDirection: 'row',
    alignItems: 'center', gap: 13, borderBottomWidth: 1, borderBottomColor: nativeColors.separator, paddingVertical: 10 }}>
    <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
      backgroundColor: nativeColors.softBlue }}><Icon name={icon} size={20} color={colors.primaryHover} /></View>
    <View style={{ flex: 1, gap: 3 }}>
      <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '700' }}>{title}</Text>
      {!!subtitle && <Text style={{ color: nativeColors.secondary, fontSize: 12 }}>{subtitle}</Text>}
    </View>
    <Icon name="chevron-forward" size={17} color={nativeColors.secondary} />
  </Pressable></Link>;
}

export default function NativeSettingsScreen() {
  const { user, signOut, updateName, projectRole, demoDataEnabled, setProjectRole, setDemoDataEnabled } = useAuth();
  const { reset } = useOnboarding();
  const { reduceMotion } = useLayout();
  const router = useRouter();
  const [error, setError] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(user?.name || '');
  const { showToast } = useToast();
  const confirmSignOut = () => Alert.alert('Sign out of PawLink?', 'You can sign back in whenever you need to.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Sign out', style: 'destructive', onPress: () => void signOut()
      .then(() => { showToast({ title: 'Signed out' }); router.replace({ pathname: '/auth', params: { next: '/' } }); })
      .catch(e => setError(errorMessage(e))) },
  ]);
  const saveName = async () => {
    try {
      const name = normalizeDisplayName(draftName);
      await updateName(name);
      setEditingName(false);
      setError('');
      showToast({ title: 'Name updated', message: `Your name is now ${name}.` });
    } catch (e) {
      const message = errorMessage(e);
      setError(message);
      showToast({ title: 'Could not update name', message, tone: 'error' });
    }
  };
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
  return <NativePage>
    <NativeTitle title="Settings" subtitle="Your account, updates, and help." />
    <View style={{ gap: 8 }}>
      <NativeSectionTitle title="Account" />
      <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: nativeColors.separator }}>
      {user ? <>
        <View style={{ paddingVertical: 12, gap: 5 }}>
          <Text style={{ color: colors.ink, fontSize: 17, fontWeight: '800' }}>{user.name}</Text>
          <Text style={{ color: nativeColors.secondary, fontSize: 13 }}>{user.email}</Text>
          <Text style={{ color: colors.primaryHover, fontSize: 12, fontWeight: '700', textTransform: 'capitalize' }}>
            {user.roles.join(' · ')}
          </Text>
        </View>
        {editingName ? <View style={{ gap: 10, paddingBottom: 12 }}>
          <TextInput accessibilityLabel="Name" autoCapitalize="words" autoCorrect maxLength={100}
            onChangeText={setDraftName} value={draftName}
            style={{ minHeight: 50, borderWidth: 1, borderColor: nativeColors.separator, borderRadius: 12,
              paddingHorizontal: 14, color: colors.ink, fontSize: 16 }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable accessibilityRole="button" onPress={() => setEditingName(false)}
              style={{ flex: 1, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
                borderWidth: 1, borderColor: nativeColors.separator }}>
              <Text style={{ color: colors.ink, fontWeight: '700' }}>Cancel</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => void saveName()}
              style={{ flex: 1, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
                backgroundColor: nativeColors.blue }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Save</Text>
            </Pressable>
          </View>
        </View> : <Pressable accessibilityRole="button" onPress={() => { setDraftName(user.name); setEditingName(true); }}
          style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12,
            borderBottomWidth: 1, borderBottomColor: nativeColors.separator }}>
          <Icon name="pencil-outline" size={20} color={nativeColors.blue} />
          <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '700' }}>Change name</Text>
        </Pressable>}
        <SettingsRow href="/dashboard" icon="grid-outline" title="Shelter workspace" subtitle="Applications, reports, and approved tools" />
        {!isDemo && <SettingsRow href={{ pathname: '/auth', params: { mode: 'reset' } }} icon="key-outline" title="Reset password" />}
        {!!error && <Text accessibilityRole="alert" style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>}
      </> : <SettingsRow href="/auth" icon="person-circle-outline" title="Sign in" subtitle="Follow applications and private updates" />}
      </View>
    </View>
    {user && <View style={{ gap: 10 }}>
      <NativeSectionTitle title="Project demo" />
      <Text style={{ color: nativeColors.secondary, fontSize: 13, lineHeight: 19 }}>
        Preview each workspace without changing your real Supabase permissions. Demo data stays only on this device.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
        {(['adopter', 'volunteer', 'staff', 'admin'] as Role[]).map(role => <Pressable key={role}
          accessibilityRole="button" accessibilityState={{ selected: projectRole === role }}
          onPress={() => void setProjectRole(role).then(() => showToast({ title: `${role[0].toUpperCase()}${role.slice(1)} view active` }))}
          style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center',
            backgroundColor: projectRole === role ? nativeColors.blue : '#FFFFFF', borderWidth: 1,
            borderColor: projectRole === role ? nativeColors.blue : nativeColors.separator }}>
          <Text style={{ color: projectRole === role ? '#FFFFFF' : colors.ink, fontSize: 13,
            fontWeight: '800', textTransform: 'capitalize' }}>{role}</Text>
        </Pressable>)}
      </View>
      <Pressable accessibilityRole="button" onPress={() => void setDemoDataEnabled(!demoDataEnabled).then(() =>
        showToast({ title: demoDataEnabled ? 'Live data restored' : 'Demo data loaded' }))}
        style={{ minHeight: 52, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
          backgroundColor: demoDataEnabled ? nativeColors.softYellow : nativeColors.softBlue }}>
        <Text style={{ color: demoDataEnabled ? '#5E531A' : nativeColors.blue, fontWeight: '800' }}>
          {demoDataEnabled ? 'Use live data' : 'Load demo data'}
        </Text>
      </Pressable>
      <Text style={{ color: nativeColors.secondary, fontSize: 12, lineHeight: 18 }}>
        {demoDataEnabled ? 'The 11 sample pet profiles and local demo actions are active.' : 'Live Supabase records are active.'}
      </Text>
    </View>}
    <View style={{ gap: 8 }}>
      <NativeSectionTitle title="Help and information" />
      <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: nativeColors.separator }}>
      <SettingsRow href="/activity" icon="notifications-outline" title="Activity" subtitle="Applications, reports, and updates" />
      <SettingsRow href="/about" icon="help-circle-outline" title="How it works" />
      <SettingsRow href="/volunteer" icon="hand-left-outline" title="Volunteering" />
      <SettingsRow href="/privacy" icon="lock-closed-outline" title="Privacy" />
      <SettingsRow href={`mailto:${contactEmail}`} icon="mail-outline" title="Contact the shelter" />
      </View>
    </View>
    {Platform.OS === 'ios' && <View style={{ gap: 8 }}>
      <NativeSectionTitle title="Device" />
      <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings().catch(() =>
        Alert.alert('Could not open Settings', 'Open Settings on your iPhone to manage PawLink permissions.'))}
        style={{ minHeight: 58, borderTopWidth: 1, borderBottomWidth: 1, borderColor: nativeColors.separator,
          flexDirection: 'row', alignItems: 'center', gap: 13 }}>
        <Icon name="options-outline" size={21} color={nativeColors.blue} />
        <Text style={{ flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' }}>Open iPhone settings</Text>
        <Icon name="chevron-forward" size={17} color={nativeColors.secondary} />
      </Pressable>
    </View>}
    <View style={{ gap: 7, paddingTop: 4 }}>
      <NativeSectionTitle title="About PawLink" />
      <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }}>{shelterName} · Version {Constants.expoConfig?.version || '1.0.0'}</Text>
      <Text style={{ color: nativeColors.secondary, fontSize: 12, fontWeight: '700' }}>Contributors</Text>
      {contributors.map(name => <Text key={name} style={{ color: nativeColors.secondary, fontSize: 13 }}>{name}</Text>)}
      <Text style={{ color: nativeColors.secondary, fontSize: 12 }}>Text size and screen reader settings follow your device.</Text>
      <Text style={{ color: nativeColors.secondary, fontSize: 12 }}>Reduced motion: {reduceMotion ? 'on' : 'device setting'}</Text>
    </View>
    <View style={{ gap: 10 }}>
      <NativeSectionTitle title="Data and session" />
      {user && <Pressable accessibilityRole="button" onPress={confirmSignOut}
        style={{ minHeight: 52, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
          backgroundColor: nativeColors.softBlue }}>
        <Text style={{ color: nativeColors.blue, fontWeight: '800' }}>Log out</Text>
      </Pressable>}
      <Pressable accessibilityRole="button" onPress={eraseDeviceData}
        style={{ minHeight: 52, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
          backgroundColor: '#FCECEC' }}>
        <Text style={{ color: colors.danger, fontWeight: '800' }}>Erase all data</Text>
      </Pressable>
      <Text style={{ color: nativeColors.secondary, fontSize: 12, lineHeight: 18 }}>
        Erasing device data resets PawLink here. Shelter records you already submitted remain with the shelter.
      </Text>
    </View>
  </NativePage>;
}
