import { Fragment, useState, type ReactNode } from 'react';
import { Alert, Linking, Platform, StyleSheet, View } from 'react-native';
import { Link, useRouter, type Href } from 'expo-router';
import Constants from 'expo-constants';
import Feather from '@expo/vector-icons/Feather';
import Animated from 'react-native-reanimated';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { GlowField } from '../auth/AuthField';
import { api, errorMessage } from '../pets/api';
import { isDemo } from '../../lib/supabase';
import { contactEmail, radius } from '../../lib/theme';
import { useTheme } from '../../lib/appearance';
import { NativePage, PillButton, Toggle, type FeatherName } from '../../components/NativeUI';
import { NativeText as Text, typeScale } from '../../components/NativeTypography';
import { DogMascot } from '../../components/DogMascot';
import { PressScale, rise } from '../../components/motion';
import { useToast } from '../../components/ToastProvider';
import { useOnboarding } from '../onboarding/state';
import { contributors, normalizeDisplayName } from './account';
import { SegmentedControl } from './SegmentedControl';
import type { Role } from '../pets/types';
import { demoShelters } from '../pets/demo';

const roles: Role[] = ['adopter', 'volunteer', 'staff', 'admin'];
const capitalize = (value: string) => value[0].toUpperCase() + value.slice(1);

/** One settings row: icon in a round well, label, and a chevron or a trailing control. */
function Row({ icon, label, href, onPress, trailing, danger }: {
  icon: FeatherName; label: string; href?: Href; onPress?: () => void; trailing?: ReactNode; danger?: boolean;
}) {
  const { c } = useTheme();
  const color = danger ? c.danger : c.ink;
  const content = <>
    <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
      backgroundColor: danger ? c.dangerSoft : c.surface2 }}>
      <Feather name={icon} size={16} color={color} />
    </View>
    <Text style={{ flex: 1, color, fontSize: 15, fontWeight: '500' }}>{label}</Text>
    {trailing ?? <Feather name="chevron-right" size={18} color={c.ink3} />}
  </>;
  const style = { minHeight: 58, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 14, paddingHorizontal: 16 };
  if (href) return <Link href={href} asChild><PressScale accessibilityRole="link" scaleTo={0.98} style={style}>{content}</PressScale></Link>;
  if (onPress) return <PressScale accessibilityRole="button" scaleTo={0.98} onPress={onPress} style={style}>{content}</PressScale>;
  return <View style={style}>{content}</View>;
}

function SectionLabel({ children }: { children: string }) {
  const { c } = useTheme();
  return <Text accessibilityRole="header" style={{ color: c.ink2, fontSize: 13, fontWeight: '700', paddingHorizontal: 4 }}>{children}</Text>;
}

/** A titled group of rows on one rounded surface, separated by hairlines. */
function Group({ title, index, children }: { title: string; index: number; children: ReactNode }) {
  const { c } = useTheme();
  const rows = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return <Animated.View entering={rise(index)} style={{ gap: 8 }}>
    <SectionLabel>{title}</SectionLabel>
    <View style={{ backgroundColor: c.surface, borderRadius: radius.xxl, paddingVertical: 4,
      ...(c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
      {rows.map((row, i) => <Fragment key={i}>
        {i > 0 && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.lineStrong, marginLeft: 64, opacity: 0.6 }} />}
        {row}
      </Fragment>)}
    </View>
  </Animated.View>;
}

export default function NativeSettingsScreen() {
  const { user, signOut, updateName, projectRole, demoDataEnabled, setProjectRole, setDemoDataEnabled,
    activeShelterId, setActiveShelterId, resetDemoData } = useAuth();
  const assignedShelters = [...new Set(user?.memberships.filter(m => m.role !== 'adopter').map(m => m.organization_id) ?? [])];
  const shelters = useQuery({ queryKey: ['shelters', 'membership-picker', user?.id, demoDataEnabled],
    queryFn: () => api.shelters(), enabled: !demoDataEnabled && assignedShelters.length > 0 });
  const { c, dark } = useTheme();
  const { reset } = useOnboarding();
  const router = useRouter();
  const { showToast } = useToast();
  const [error, setError] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(user?.name || '');

  const fail = (title: string, e: unknown) => {
    const message = errorMessage(e);
    setError(message);
    showToast({ title, message, tone: 'error' });
  };
  const saveName = async () => {
    try {
      const name = normalizeDisplayName(draftName);
      await updateName(name);
      setEditingName(false);
      setError('');
      showToast({ title: 'Name updated' });
    } catch (e) {
      fail('Couldn’t update name', e);
    }
  };
  const confirmLogOut = () => Alert.alert('Log out of PawLink?', user?.isGuest
    ? 'This guest profile has no recovery login. Logging out can make your messages, applications, and saved pets inaccessible. Stay signed in until you link an account.' : undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log out', style: 'destructive', onPress: () => void signOut()
      .then(() => { showToast({ title: 'Logged out' }); router.replace({ pathname: '/auth', params: { next: '/' } }); })
      .catch(e => fail('Couldn’t log out', e)) },
  ]);
  const eraseDeviceData = () => Alert.alert(
    'Erase PawLink data on this device?',
    user?.isGuest ? 'This logs you out and resets onboarding. Your unlinked guest profile may become inaccessible, including its messages and applications.'
      : 'This logs you out and resets onboarding here. Applications and reports you already sent stay with the shelter.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Erase data', style: 'destructive', onPress: () => void (async () => {
        try {
          await signOut();
          await reset();
          showToast({ title: 'Device data erased' });
          router.replace('/intro');
        } catch (e) {
          fail('Couldn’t erase data', e);
        }
      })() },
    ],
  );
  const contact = () => void Linking.openURL(`mailto:${contactEmail}`).catch(() =>
    Alert.alert('Mail is unavailable', `Email us at ${contactEmail}.`));
  const deviceSettings = () => void Linking.openSettings().catch(() =>
    Alert.alert('Couldn’t open Settings', 'Open Settings on your phone to manage PawLink.'));
  const toggleDemo = (enabled: boolean) => void setDemoDataEnabled(enabled).then(() =>
    showToast(enabled ? { title: 'Project demo on', message: 'Sample shelters and records. Live data is untouched.' }
      : { title: 'Back to your account', message: 'Live data and your real shelter access are restored.' }));
  const resetDemo = () => Alert.alert('Reset sample data?',
    'Every sample application, conversation, rescue and change on this device returns to its starting state. Your real account is not affected.',
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Reset', style: 'destructive', onPress: () => void resetDemoData()
      .then(() => showToast({ title: 'Sample data reset' }))
      .catch(error => showToast({ title: 'Couldn’t reset sample data', message: errorMessage(error), tone: 'error' })) }]);

  let order = 0;
  const next = () => order++;

  return <NativePage header contentContainerStyle={{ gap: 22 }}>
    <Animated.View entering={rise(next())}>
      <Link href={user ? '/profile' : '/auth'} asChild><PressScale accessibilityRole="link" scaleTo={0.98}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.xxl,
          backgroundColor: c.surface, overflow: 'hidden',
          ...(dark ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
        <View style={{ borderRadius: 29, boxShadow: `0px 0px 22px ${c.glowSoft}` }}>
          <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: c.accent,
            alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
            <DogMascot size={54} />
          </View>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={typeScale.headline}>{user?.name || 'Sign in'}</Text>
          <Text numberOfLines={1} style={{ color: c.ink2, fontSize: 13 }}>{user?.email || 'Track applications and updates'}</Text>
        </View>
        <Feather name="chevron-right" size={18} color={c.ink3} />
      </PressScale></Link>
    </Animated.View>

    {editingName && <Animated.View entering={rise(0)} style={{ gap: 12, padding: 16, borderRadius: radius.xxl, backgroundColor: c.surface,
      ...(dark ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
      <GlowField icon="user" accessibilityLabel="Name" autoCapitalize="words" autoCorrect maxLength={100} autoFocus
        onChangeText={setDraftName} value={draftName} onSubmitEditing={() => void saveName()} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><PillButton tone="secondary" label="Cancel" onPress={() => setEditingName(false)} /></View>
        <View style={{ flex: 1 }}><PillButton tone="primary" label="Save" onPress={() => void saveName()} /></View>
      </View>
    </Animated.View>}
    {!!error && <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: 13 }}>{error}</Text>}

    {user && <Group title="Account" index={next()}>
      <Row icon="shield" label={user.isGuest?'Save my account':'Login and recovery'} href="/save-account"/>
      <Row icon="edit-2" label="Edit name" onPress={() => { setDraftName(user.name); setEditingName(true); }} />
      {user.roles.some(role => role !== 'adopter') && <Row icon="grid" label="Shelter workspace" href="/dashboard" />}
      {!demoDataEnabled && <Row icon="user-plus" label="Join a shelter team" href="/join-shelter" />}
      {!isDemo && <Row icon="key" label="Reset password" href={{ pathname: '/auth', params: { mode: 'reset' } }} />}
    </Group>}

    {!demoDataEnabled && assignedShelters.length > 0 && <Group title="Active shelter" index={next()}>
      {assignedShelters.map(id => <Row key={id} icon="home"
        label={shelters.data?.find(shelter => shelter.id === id)?.name || 'Assigned shelter'}
        onPress={() => setActiveShelterId(id)} trailing={<Text>{activeShelterId === id ? '✓' : ''}</Text>} />)}
    </Group>}

    <Group title="General" index={next()}>
      <Row icon="bell" label="Notifications" href="/activity" />
      <Row icon="smartphone" label={Platform.OS === 'ios' ? 'iPhone settings' : 'Phone settings'} onPress={deviceSettings} />
    </Group>

    {user && <Group title="Project demo" index={next()}>
      <Row icon="database" label="Use sample workspace" trailing={<Toggle accessibilityLabel="Project demo"
        value={demoDataEnabled} onValueChange={toggleDemo} />} />
      {demoDataEnabled && demoShelters.map(shelter => <Row key={shelter.id} icon="home" label={shelter.name}
        onPress={() => { setActiveShelterId(shelter.id); showToast({ title: `Viewing ${shelter.name}` }); }}
        trailing={<Text>{activeShelterId === shelter.id ? '✓' : ''}</Text>} />)}
      {demoDataEnabled && <Row icon="rotate-ccw" label="Reset sample data" onPress={resetDemo} />}
    </Group>}

    {user && demoDataEnabled && <Animated.View entering={rise(next())} style={{ gap: 8 }}>
      <SectionLabel>Project demo · View as</SectionLabel>
      <SegmentedControl accessibilityLabel="Demo role" value={projectRole}
        options={roles.map(role => ({ value: role, label: capitalize(role) }))}
        onChange={role => void setProjectRole(role).then(() => showToast({ title: `${capitalize(role)} view` }))} />
      <Text style={{ color: c.ink2, fontSize: 12, lineHeight: 17, paddingHorizontal: 4 }}>
        Sample roles and shelters only change this demo. Turning it off restores your real account and access.
      </Text>
    </Animated.View>}

    <Group title="Help" index={next()}>
      <Row icon="help-circle" label="How it works" href="/about" />
      <Row icon="heart" label="Volunteer" href="/volunteer" />
      <Row icon="lock" label="Privacy" href="/privacy" />
      <Row icon="mail" label="Contact the shelter" onPress={contact} />
    </Group>

    <Group title="Data" index={next()}>
      <Row icon="trash-2" label="Erase data on this device" onPress={eraseDeviceData} danger />
    </Group>

    <Animated.View entering={rise(next())}>
      <Text style={{ color: c.ink3, fontSize: 12, textAlign: 'center', lineHeight: 18 }}>
        PawLink {Constants.expoConfig?.version || '1.0.0'}
        {' · '}{contributors.join(' · ')}
      </Text>
    </Animated.View>

    {user && <Animated.View entering={rise(next())}>
      <PillButton tone="primary" icon="log-out" label="Log out" onPress={confirmLogOut} />
    </Animated.View>}
  </NativePage>;
}
