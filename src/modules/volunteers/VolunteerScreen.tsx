import { useEffect, useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { Platform, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../pets/api';
import type { RoleRequest } from '../pets/types';
import { useAuth } from '../auth/provider';
import { NativePage, PillButton, StatusPill, Surface, type Tone } from '../../components/NativeUI';
import { DisplayText, NativeText as Text, typeScale } from '../../components/NativeTypography';
import { rise } from '../../components/motion';
import { SegmentedBar, StatNumber, StepTrack } from '../../components/fx';
import { useToast } from '../../components/ToastProvider';
import { useTheme } from '../../lib/appearance';
import { FormNotice, NativeField } from '../rescue/fields';
import { ConsentCheck } from '../rescue/fields';
import { ShelterPicker } from '../shelters/ShelterPicker';
import { usePersonalProfile } from '../onboarding/usePersonalProfile';
import { useLocalSearchParams } from 'expo-router';

/** Characters the shelter asks for before an interest can be sent. */
const MIN_REASON = 20;
const pathSteps = ['Interest', 'Review', 'Access'];

const capitalize = (value: string) => value[0].toUpperCase() + value.slice(1);
const requestTone = (status: string): Tone => status === 'rejected' ? 'danger' : status === 'pending' ? 'accentSoft' : 'accent';

function RequestCard({ request }: { request: RoleRequest }) {
  const { c } = useTheme();
  return <Animated.View entering={rise(0)} layout={LinearTransition}
    style={{ backgroundColor: c.surface2, borderRadius: 22, padding: 16, gap: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 15, fontWeight: '700' }}>Your volunteer request</Text>
        <Text style={{ color: c.ink2, fontSize: 12 }}>Sent {new Date(request.created_at).toLocaleDateString()}</Text>
      </View>
      <StatusPill label={capitalize(request.status)} tone={requestTone(request.status)} />
    </View>
    <Text style={{ color: c.ink2, fontSize: 14, lineHeight: 20 }}>{request.reason}</Text>
    {!!request.decision_reason && <Text style={{ lineHeight: 21 }}>Shelter response: {request.decision_reason}</Text>}
  </Animated.View>;
}

export default function VolunteerScreen() {
  const params=useLocalSearchParams<{shelter?:string}>();
  const { user, demoDataEnabled } = useAuth();
  const profile = usePersonalProfile();
  const { showToast } = useToast();
  const { c } = useTheme();
  const [reason, setReason] = useState('');
  const [shelter, setShelter] = useState(params.shelter??'');
  const [availability, setAvailability] = useState('');
  const [experience, setExperience] = useState('');
  const [contact, setContact] = useState(user?.email ?? '');
  const [consent, setConsent] = useState(false);
  const retryKey = useRef(Crypto.randomUUID());
  useEffect(() => {
    if (!profile.data) return;
    setAvailability(current => current || profile.data?.home.time_available || '');
    setExperience(current => current || profile.data?.home.experience || '');
    setContact(current => current || profile.data?.contact || '');
  }, [profile.data]);
  const query = useQueryClient();
  const requests = useQuery({
    queryKey: ['roleRequests', demoDataEnabled ? 'demo' : 'live', user?.id],
    queryFn: () => api.roleRequests(),
    enabled: !!user,
  });
  const request = useMutation({
    mutationFn: () => api.command('request_volunteer_access', { p_reason: reason, p_shelter: shelter,
      p_details: { availability, experience, contact, consent }, p_key: retryKey.current }, user?.id),
    onSuccess: () => {
      void query.invalidateQueries({ queryKey: ['roleRequests'] });
      void query.invalidateQueries({ queryKey: ['volunteer-work'] });
      retryKey.current = Crypto.randomUUID();
      if (Platform.OS !== 'web') showToast({ title: 'Interest sent', message: 'The shelter team will review it.', tone: 'success' });
    },
    onError: (error) => {
      if (Platform.OS !== 'web') showToast({ title: 'Could not send interest', message: errorMessage(error), tone: 'error' });
    },
  });
  const mine = requests.data?.filter((r) => r.user_id === user?.id && (!shelter || r.organization_id === shelter)) ?? [];
  const pending = mine.some((r) => r.status === 'pending');
  const length = reason.trim().length;

  // Where this person is on the way to volunteer access, from their own requests.
  const latest = mine.reduce<RoleRequest | undefined>((newest, r) => !newest || r.created_at > newest.created_at ? r : newest, undefined);
  // Approval grants the membership on the server; until the session refreshes
  // (and in the sample workspace) the approved request already means access.
  const volunteer = !!user?.memberships.some(m => m.organization_id === shelter && m.role === 'volunteer')
    || (!!shelter && latest?.status === 'approved');
  const rejected = !volunteer && latest?.status === 'rejected';
  const stage = volunteer ? pathSteps.length : !latest ? 0 : latest.status === 'approved' ? 2 : 1;
  const stageLabel = volunteer ? 'Volunteer' : !latest ? 'Not started' : capitalize(latest.status);

  return <NativePage header contentContainerStyle={{ gap: 18 }}>
    <Animated.View entering={rise(0)}>
      <Surface style={{ overflow: 'hidden', gap: 10, paddingVertical: 26 }}>
        <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>KINDNESS LOOKS GOOD ON YOU</Text>
        <DisplayText accessibilityRole="header" style={typeScale.title}>A little time. A real difference.</DisplayText>
        <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 22 }}>Support the shelter’s work as an approved volunteer.</Text>
      </Surface>
    </Animated.View>

    <ShelterPicker label="Shelter you want to volunteer with" value={shelter} onChange={id => { setShelter(id); request.reset(); retryKey.current = Crypto.randomUUID(); }} />

    {!!user && <Animated.View entering={rise(1)}>
      <Surface style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>Your path</Text>
          <StatusPill label={stageLabel} tone={rejected ? 'danger' : volunteer ? 'accent' : 'sunken'} />
        </View>
        <StepTrack steps={pathSteps} current={stage} tone={rejected ? 'danger' : 'accent'}
          accessibilityLabel={stage >= pathSteps.length ? 'Volunteer access granted'
            : `${stageLabel}, step ${stage + 1} of ${pathSteps.length}`} />
      </Surface>
    </Animated.View>}

    <Animated.View entering={rise(2)}>
      <Surface style={{ gap: 14 }}>
        <Text accessibilityRole="header" style={typeScale.title2}>Start with a conversation.</Text>
        <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 22 }}>
          Our team will discuss your availability, experience, and the work you can safely help with. Volunteers receive
          assignments from shelter staff. You can accept or decline an offered case, review safety instructions, and share
          progress. Never enter private property or approach an animal beyond your training.
        </Text>
        <FormNotice tone="attention">
          Submitting interest does not grant volunteer access. An administrator reviews each request before enabling the
          volunteer dashboard.
        </FormNotice>
        {volunteer ? (
          <View style={{ gap: 14 }}>
            {mine.map((r) => <RequestCard key={r.id} request={r} />)}
            <PillButton tone="primary" icon="grid" label="Open your volunteer dashboard" href="/dashboard" />
          </View>
        ) : !user ? (
          <PillButton tone="primary" label="Sign in to express interest" href={{ pathname: '/auth', params: { next: '/volunteer' } }} />
        ) : (
          <View style={{ gap: 14 }}>
            {mine.map((r) => <RequestCard key={r.id} request={r} />)}
            {request.isSuccess ? (
              <FormNotice tone="success">Your interest has been sent to the shelter team.</FormNotice>
            ) : (
              <>
                <NativeField
                  label="Why would you like to volunteer?"
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  required
                  hint="At least 20 characters."
                  placeholder="Your availability, experience, and how you’d like to help…"
                />
                <NativeField label="When are you available?" value={availability} onChangeText={setAvailability} multiline required placeholder="Days, times, and how often you can help" />
                <NativeField label="Animal care experience" value={experience} onChangeText={setExperience} multiline required placeholder="Your experience, training, or that you are just starting" />
                <NativeField label="Contact email or phone" value={contact} onChangeText={setContact} autoCapitalize="none" required />
                <ConsentCheck checked={consent} onChange={setConsent} label="I agree to share these answers with this shelter for volunteer review." />
                {/* Fills one segment per character until the minimum is met. */}
                <View style={{ gap: 6 }}>
                  <SegmentedBar value={Math.min(1, length / MIN_REASON)} segments={MIN_REASON} height={8} gap={2}
                    glow={length >= MIN_REASON} accessibilityLabel={`${Math.min(length, MIN_REASON)} of ${MIN_REASON} characters`} />
                  <View style={{ alignSelf: 'flex-end' }}>
                    <StatNumber value={Math.min(length, MIN_REASON)} suffix={`/${MIN_REASON}`} size={12} duration={200}
                      color={length >= MIN_REASON ? c.accentText : c.ink2} />
                  </View>
                </View>
                {!!request.error && <FormNotice tone="error">{errorMessage(request.error)}</FormNotice>}
                <PillButton
                  tone="primary"
                  icon="send"
                  label={request.isPending ? 'Sending…' : 'Send volunteer interest'}
                  disabled={!shelter || availability.trim().length < 5 || experience.trim().length < 10 || contact.trim().length < 5 || !consent || length < MIN_REASON || pending || request.isPending}
                  onPress={() => request.mutate()}
                />
              </>
            )}
          </View>
        )}
      </Surface>
    </Animated.View>
  </NativePage>;
}
