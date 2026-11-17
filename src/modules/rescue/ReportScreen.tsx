import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { ZoomIn } from 'react-native-reanimated';
import * as Crypto from 'expo-crypto';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { rescueSchema, type RescueInput } from '../pets/schemas';
import { api, errorMessage } from '../pets/api';
import { useAuth } from '../auth/provider';
import {
  Page,
  TitleBlock,
  Notice,
  Card,
  FormField,
  Check,
  Choices,
  Button,
  Empty,
  Heading,
  Body,
} from '../../components/ui';
import { space } from '../../lib/theme';
import { NativePage, NativeTitle, PillButton, Surface } from '../../components/NativeUI';
import { NativeText as Text, NumberText } from '../../components/NativeTypography';
import { useToast } from '../../components/ToastProvider';
import { useTheme } from '../../lib/appearance';
import { haptics, rise } from '../../components/motion';
import { Glow } from '../../components/fx';
import { ConsentCheck, FormNotice, FormSection, LevelChoice, NativeFormField } from './fields';
import { ShelterPicker } from '../shelters/ShelterPicker';
import { usePersonalProfile } from '../onboarding/usePersonalProfile';

/** Confirmation after a report is sent: a glowing check and the reference to quote. */
function ReportReceipt({ id, signedIn }: { id: string; signedIn: boolean }) {
  const reference = id.slice(0,8).toUpperCase();
  const { c } = useTheme();
  useEffect(() => { haptics.success(); }, []);
  return <NativePage header contentContainerStyle={{ gap: 18 }}>
    <View style={{ height: 200, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View entering={ZoomIn.springify(420).dampingRatio(1)}>
        <Glow pulse radius={36} style={{ borderRadius: 48 }}>
          <View accessible accessibilityLabel="Report sent" style={{ width: 96, height: 96, borderRadius: 48,
            backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="check" size={44} color={c.accentInk} />
          </View>
        </Glow>
      </Animated.View>
    </View>
    <Animated.View entering={rise(1)} style={{ gap: 8 }}>
      <NativeTitle title="Report sent" />
      <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 22 }}>
        It’s in the shelter’s review queue. A response or rescue isn’t guaranteed.
      </Text>
    </Animated.View>
    <Animated.View entering={rise(2)}>
      <Surface style={{ gap: 8 }}>
        <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>YOUR REFERENCE</Text>
        <NumberText selectable style={{ fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: 1 }}>{reference}</NumberText>
      </Surface>
    </Animated.View>
    <Animated.View entering={rise(3)}>
      <FormNotice tone="attention">For immediate danger, contact local emergency or animal welfare services.</FormNotice>
    </Animated.View>
    <Animated.View entering={rise(4)}>
      <PillButton label="View report and add optional photos" href={{pathname:'/rescues/[id]',params:{id}}} />
      <PillButton tone="primary" label={signedIn ? 'View Activity' : 'Back to home'} href={signedIn ? '/activity' : '/'} />
    </Animated.View>
  </NativePage>;
}

export default function ReportScreen() {
  const { user } = useAuth();
  const profile = usePersonalProfile();
  const { showToast } = useToast();
  const { c } = useTheme();
  const key = useRef(Crypto.randomUUID());
  const [receipt, setReceipt] = useState('');
  const query = useQueryClient();
  const form = useForm<RescueInput>({
    resolver: zodResolver(rescueSchema),
    defaultValues: {
      organization_id: '',
      reporter_name: user?.name ?? '',
      reporter_contact: user?.email ?? '',
      description: '',
      location_details: '',
      urgency: 'normal',
      consent: false,
    },
  });
  const shelterChoice = <View style={{ gap: 10 }}><Controller control={form.control} name="organization_id"
    render={({ field }) => <ShelterPicker label="Receiving shelter" value={field.value} onChange={field.onChange} />} />
    {!!form.formState.errors.organization_id && <FormNotice tone="error">{form.formState.errors.organization_id.message}</FormNotice>}
  </View>;
  useEffect(() => {
    if (!profile.data) return;
    if (!form.getFieldState('reporter_name').isDirty) form.setValue('reporter_name', profile.data.full_name);
    if (!form.getFieldState('reporter_contact').isDirty) form.setValue('reporter_contact', profile.data.contact || user?.email || '');
  }, [profile.data, form, user?.email]);
  const submit = useMutation({
    mutationFn: (data: RescueInput) => api.submitRescue(data, key.current, user?.id),
    onSuccess: (id) => {
      setReceipt(id);
      void query.invalidateQueries({ queryKey: ['rescues'] });
      if (Platform.OS !== 'web') showToast({ title: 'Report sent', message: 'Your shelter reference is ready.', tone: 'success' });
    },
    onError: (error) => {
      if (Platform.OS !== 'web') showToast({ title: 'Could not send report', message: errorMessage(error), tone: 'error' });
    },
  });
  if (Platform.OS !== 'web') {
    if (receipt) return <ReportReceipt id={receipt} signedIn={!!user} />;
    return <NativePage header contentContainerStyle={{ gap: 18 }}>
      <Animated.View entering={rise(0)}><NativeTitle eyebrow="Private report" title="Report an animal" /></Animated.View>
      <Animated.View entering={rise(1)}>
        <FormNotice tone="attention">
          Not an emergency service. Keep a safe distance from injured or aggressive animals and contact local emergency services if anyone is in immediate danger.
        </FormNotice>
      </Animated.View>
      <Animated.View entering={rise(2)}>
        <FormSection index={1} title="Your details">
          {shelterChoice}
          <NativeFormField control={form.control} name="reporter_name" label="Your name" autoComplete="name" required />
          <NativeFormField control={form.control} name="reporter_contact" label="Contact email or phone" autoCapitalize="none" required />
        </FormSection>
      </Animated.View>
      <Animated.View entering={rise(3)}>
        <FormSection index={2} title="What did you see?">
          <NativeFormField control={form.control} name="location_details" label="Where is the animal?"
            hint="An address or nearby landmark helps our team. This will not be published."
            placeholder="Street, barangay, and a nearby landmark" multiline required />
          <NativeFormField control={form.control} name="description" label="What’s happening?"
            placeholder="Describe the animal, their condition, and when you saw them." multiline required />
          <Controller control={form.control} name="urgency" render={({ field }) => <LevelChoice
            label="How urgent does it seem?" value={field.value} onChange={field.onChange}
            options={[{ value: 'low', label: 'No immediate concern' },
              { value: 'normal', label: 'Needs attention' }, { value: 'urgent', label: 'Urgent concern' }]} />} />
        </FormSection>
      </Animated.View>
      <Animated.View entering={rise(4)}>
        <FormSection index={3} title="Consent">
          <Controller control={form.control} name="consent" render={({ field }) => <ConsentCheck checked={field.value}
            onChange={field.onChange} label="I agree to share this information privately with authorized shelter staff so they can review and respond to my report." />} />
          {!!form.formState.errors.consent && <FormNotice tone="error">{form.formState.errors.consent.message}</FormNotice>}
        </FormSection>
      </Animated.View>
      <Animated.View entering={rise(5)} style={{ gap: 12 }}>
        {!!submit.error && <FormNotice tone="error">{errorMessage(submit.error)}</FormNotice>}
        <PillButton tone="primary" icon="send" label={submit.isPending ? 'Sending…' : 'Send private report'}
          disabled={submit.isPending} onPress={form.handleSubmit(data => submit.mutate(data))} />
        <Text style={{ color: c.ink2, fontSize: 12, lineHeight: 18 }}>
          Please report only what you observed. The shelter reviews reports manually based on its capacity.
        </Text>
      </Animated.View>
    </NativePage>;
  }
  if (receipt)
    return (
      <Page narrow>
        <Empty
          title="Thank you for looking out for them."
          body="Your private report is in the shelter’s triage queue. A staff member will review it; a response or rescue is not guaranteed."
        >
          <Body>Reference: {receipt.slice(0, 8).toUpperCase()}</Body>
          <Button href={{pathname:'/rescues/[id]',params:{id:receipt}}}>View report and add optional photos</Button>
          <Button href={user ? '/dashboard' : '/'}>
            {user ? 'Go to my dashboard' : 'Back to home'}
          </Button>
        </Empty>
        <Notice tone="attention">
          If the animal or a person is in immediate danger, contact local emergency or animal
          welfare services now.
        </Notice>
      </Page>
    );
  return (
    <Page narrow>
      <TitleBlock
        eyebrow="A LITTLE ACTION CAN MAKE A DIFFERENCE"
        title="Help an animal be seen."
        subtitle="Tell our shelter team what you noticed. Reports, contact details, and exact locations are kept private."
      />
      <Notice tone="attention">
        This is not an emergency service. Do not approach an aggressive or injured animal. Keep a
        safe distance and contact local emergency or animal welfare services if there is immediate
        danger.
      </Notice>

      <Card>
        <Heading level={2}>How can the shelter reach you?</Heading>
        {shelterChoice}
        <FormField
          control={form.control}
          name="reporter_name"
          label="Your name"
          autoComplete="name"
          required
        />
        <FormField
          control={form.control}
          name="reporter_contact"
          label="Contact email or phone"
          autoCapitalize="none"
          required
        />
      </Card>

      <Card>
        <Heading level={2}>What did you see?</Heading>
        <FormField
          control={form.control}
          name="location_details"
          label="Where is the animal?"
          hint="An address or nearby landmark helps our team. This will not be published."
          placeholder="Street, barangay, and a helpful landmark"
          multiline
          required
        />
        <FormField
          control={form.control}
          name="description"
          label="What’s happening?"
          placeholder="Describe the animal, their condition, and when you last saw them."
          multiline
          required
        />
        <Controller
          control={form.control}
          name="urgency"
          render={({ field }) => (
            <Choices
              label="How urgent does it seem?"
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: 'low', label: 'No immediate concern' },
                { value: 'normal', label: 'Needs attention' },
                { value: 'urgent', label: 'Urgent concern' },
              ]}
            />
          )}
        />
      </Card>

      <Card>
        <Heading level={2}>Your consent</Heading>
        <Controller
          control={form.control}
          name="consent"
          render={({ field }) => (
            <Check
              checked={field.value}
              onChange={field.onChange}
              label="I agree to share this information privately with authorized shelter staff so they can review and respond to my report."
            />
          )}
        />
        {!!form.formState.errors.consent && (
          <Notice tone="error">{form.formState.errors.consent.message}</Notice>
        )}
      </Card>

      <View style={{ gap: space.md }}>
        {!!submit.error && <Notice tone="error">{errorMessage(submit.error)}</Notice>}
        <Button
          loading={submit.isPending}
          fullWidth
          onPress={form.handleSubmit((data) => submit.mutate(data))}
        >
          Send private report
        </Button>
        <Body style={{ fontSize: 12, lineHeight: 19 }}>
          Please report only what you observed. The shelter triages reports manually based on the
          situation and its available capacity.
        </Body>
      </View>
    </Page>
  );
}
