import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useAuth } from '../auth/provider';
import { usePersonalProfile } from './usePersonalProfile';
import { consentVersion, emptyProfile, profileSchema, safeDestination, type ProfileDraft } from './profile';
import { NativePage, NativeTitle, PillButton, Surface } from '../../components/NativeUI';
import { NativeText as Text, DisplayText, typeScale } from '../../components/NativeTypography';
import { StepTrack } from '../../components/fx';
import { GlowField } from '../auth/AuthField';
import { LocationField } from './LocationField';
import { PressScale } from '../../components/motion';
import { useTheme } from '../../lib/appearance';
import { radius } from '../../lib/theme';
import { errorMessage } from '../pets/api';

const titles = ['About you', 'Your pet interests', 'Your preferences', 'Life at home', 'Review your profile'];
const questions = [
  'Tell us about yourself',
  'Which companions would you like to meet?',
  'What’s your ideal pet like?',
  'What’s life like at home?',
  'Ready to start exploring?',
];

function Options({ label, values, selected, onChange }: {
  label?: string; values: string[]; selected: string[]; onChange: (value: string[]) => void;
}) {
  const { c } = useTheme();
  return <View style={{ gap: 12 }}>
    {!!label && <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: '600' }}>{label}</Text>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {['Any', ...values].map(value => {
        const active = value === 'Any' ? !selected.length : selected.includes(value);
        return <PressScale key={value} accessibilityRole="checkbox" accessibilityState={{ checked: active }}
          onPress={() => onChange(value === 'Any' ? [] : active ? selected.filter(v => v !== value) : [...selected, value])}
          style={{ minHeight: 48, paddingHorizontal: 18, borderRadius: 24, justifyContent: 'center',
            backgroundColor: active ? c.accent : c.surface2 }}>
          <Text style={{ color: active ? c.accentInk : c.ink, fontWeight: '600', textTransform: 'capitalize' }}>
            {value === 'Any' ? 'No preference' : value}
          </Text>
        </PressScale>;
      })}
    </View>
  </View>;
}

export default function ProfileSetupScreen() {
  const { user, refresh } = useAuth();
  const profile = usePersonalProfile();
  const router = useRouter();
  const { next, edit } = useLocalSearchParams<{ next?: string; edit?: string }>();
  const { c } = useTheme();
  const [draft, setDraft] = useState<ProfileDraft>(() => emptyProfile(user?.name, user?.email));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const initialized = useRef('');
  const saveChain = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (!user || profile.isPending || profile.error || initialized.current === profile.workspaceKey) return;
    initialized.current = profile.workspaceKey;
    setDraft(profile.data ?? emptyProfile(user.name === 'Friend' || user.name === 'Adopter' ? '' : user.name, user.email));
    setReady(true);
  }, [user?.id, profile.isPending, profile.data, profile.error, profile.workspaceKey]);
  function persist(value: ProfileDraft, complete = false) {
    const operation = saveChain.current.catch(() => {}).then(() => profile.saveProfile(value, complete));
    saveChain.current = operation;
    return operation;
  }
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => void persist(draft).catch(e => setError(errorMessage(e))), 700);
    return () => clearTimeout(timer);
  }, [draft, ready]);
  const update = (value: Partial<ProfileDraft>) => { setDraft(current => ({ ...current, ...value })); setError(''); };
  const step = draft.onboarding_step;
  async function advance() {
    setError('');
    if (step === 0) {
      const result = profileSchema.pick({ full_name: true, age: true, city: true }).safeParse(draft);
      if (!result.success) { setError(result.error.issues[0].message); return; }
    }
    if (step === 4 && draft.consent_version !== consentVersion) {
      setError('Please agree to the privacy information before continuing.'); return;
    }
    setBusy(true);
    try {
      if (step < 4) {
        const value = { ...draft, onboarding_step: step + 1 };
        await persist(value);
        setDraft(value);
      } else {
        await persist(draft, true);
        await refresh();
        router.replace(safeDestination(edit === '1' ? '/profile' : next) as Href);
      }
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  if (profile.error) return <NativePage safeTop><NativeTitle title="Your profile" />
    <Text accessibilityRole="alert">{errorMessage(profile.error)}</Text>
    <PillButton label="Try again" onPress={() => void profile.refetch()} /></NativePage>;
  if (!ready) return <NativePage safeTop><ActivityIndicator color={c.accentText} /></NativePage>;
  return <NativePage safeTop>
    <Stack.Screen options={{ headerShown: false }} />
    <StepTrack steps={titles} current={step} compact accessibilityLabel={`Onboarding step ${step + 1} of ${titles.length}`} />
    <View style={{ gap: 10 }}>
      <View style={{ alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.surface2 }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: c.ink2 }}>{titles[step]}</Text>
      </View>
      <DisplayText accessibilityRole="header" style={typeScale.largeTitle}>{questions[step]}</DisplayText>
      <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 23 }}>
        {user?.isGuest ? 'Your guest profile saves your journey. You can add a login later.' : 'Help shelters get to know you and find pets you would love to meet.'}
      </Text>
    </View>
    {step === 0 && <Surface style={{ gap: 14 }}>
      <Text>Full name</Text><GlowField icon="user" accessibilityLabel="Full name" placeholder="e.g. Juan Dela Cruz" autoCapitalize="words"
        value={draft.full_name} onChangeText={full_name => update({ full_name })} maxLength={100} />
      <Text>Age</Text><GlowField icon="calendar" accessibilityLabel="Age" placeholder="e.g. 28" value={draft.age?.toString() ?? ''} keyboardType="number-pad" maxLength={3}
        onChangeText={value => update({ age: /^\d+$/.test(value) ? Number(value) : null })} />
      <Text>City or municipality</Text><LocationField value={draft.city} onChangeText={city => update({ city })} />
      <Text>Email or phone · optional for now</Text><GlowField icon="mail" accessibilityLabel="Contact" value={draft.contact}
        onChangeText={contact => update({ contact })} maxLength={200} autoCapitalize="none" />
      <Text style={{ color: c.ink2 }}>Your age is private. Each shelter reviews adoption eligibility individually.</Text>
    </Surface>}
    {step === 1 && <Options values={['dog','cat','other']} selected={draft.species}
      onChange={value => update({ species: value as ProfileDraft['species'] })} />}
    {step === 2 && <View style={{ gap: 28 }}>
      <Options label="Preferred age" values={['baby','young','adult','senior']} selected={draft.pet_ages}
        onChange={value => update({ pet_ages: value as ProfileDraft['pet_ages'] })} />
      <Options label="Preferred size" values={['small','medium','large']} selected={draft.pet_sizes}
        onChange={value => update({ pet_sizes: value as ProfileDraft['pet_sizes'] })} />
      <Text style={{ color: c.ink2 }}>These preferences guide suggestions. You can still browse every pet.</Text>
    </View>}
    {step === 3 && <Surface style={{ gap: 14 }}>
      <Text style={{ color: c.ink2 }}>Optional for now. You can add details when you apply.</Text>
      {([
        ['housing','Housing type'], ['pets','Other pets at home'], ['children','Children in your household'],
        ['experience','Experience with pets'], ['time_available','Time available for a pet'],
      ] as const).map(([key, label]) => <View key={key} style={{ gap: 6 }}><Text>{label}</Text>
        <GlowField icon="home" accessibilityLabel={label} value={draft.home[key]}
          maxLength={key === 'experience' ? 1500 : key === 'housing' ? 100 : key === 'time_available' ? 500 : 1000}
          onChangeText={value => update({ home: { ...draft.home, [key]: value } })} /></View>)}
    </Surface>}
    {step === 4 && <Surface style={{ gap: 16 }}>
      <Text style={{ fontSize: 20, fontWeight: '700' }}>{draft.full_name}</Text>
      <Text>{draft.age} years · {draft.city}</Text>
      <Text>Pet interests: {draft.species.join(', ') || 'Any'}</Text>
      <Text>Ages: {draft.pet_ages.join(', ') || 'No preference'}</Text>
      <Text>Sizes: {draft.pet_sizes.join(', ') || 'No preference'}</Text>
      <PressScale accessibilityRole="checkbox" accessibilityState={{ checked: draft.consent_version === consentVersion }}
        onPress={() => update({ consent_version: draft.consent_version ? null : consentVersion })}
        style={{ minHeight: 52, padding: 14, borderRadius: 16, backgroundColor: c.surface2 }}>
        <Text>{draft.consent_version ? '✓ ' : '○ '}I agree to the privacy information and to sharing my submitted application with its shelter.</Text>
      </PressScale>
      <PillButton label="Read privacy information" tone="ghost" href="/privacy" />
    </Surface>}
    {!!error && <Text accessibilityRole="alert" style={{ color: c.danger }}>{error}</Text>}
    <PillButton label={step === 4 ? edit === '1' ? 'Save profile' : 'Start exploring' : 'Continue'} loading={busy} onPress={() => void advance()} />
    {step > 0 && <PillButton label="Back" tone="ghost" disabled={busy} onPress={() => update({ onboarding_step: step - 1 })} />}
  </NativePage>;
}
