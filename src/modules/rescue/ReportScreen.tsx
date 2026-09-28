import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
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
import { NativePage, NativeTitle, nativeColors } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { useToast } from '../../components/ToastProvider';

export default function ReportScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const key = useRef(Crypto.randomUUID());
  const [receipt, setReceipt] = useState('');
  const query = useQueryClient();
  const form = useForm<RescueInput>({
    resolver: zodResolver(rescueSchema),
    defaultValues: {
      reporter_name: user?.name ?? '',
      reporter_contact: user?.email ?? '',
      description: '',
      location_details: '',
      urgency: 'normal',
      consent: false,
    },
  });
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
    if (receipt) return <NativePage>
      <NativeTitle eyebrow="REPORT SENT" title="Thank you for helping."
        subtitle="Your private report is in the shelter’s review queue. A response or rescue is not guaranteed." />
      <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, gap: 8 }}>
        <Text style={{ color: nativeColors.secondary, fontSize: 12, fontWeight: '700' }}>YOUR REFERENCE</Text>
        <Text selectable style={{ color: '#111111', fontSize: 22, fontWeight: '900' }}>{receipt.slice(0, 8).toUpperCase()}</Text>
      </View>
      <Notice tone="attention">For immediate danger, contact local emergency or animal welfare services.</Notice>
      <Button href={user ? '/activity' : '/'} fullWidth>{user ? 'View Activity' : 'Back to home'}</Button>
    </NativePage>;
    return <NativePage>
      <NativeTitle eyebrow="PRIVATE SHELTER REPORT" title="Report an animal"
        subtitle="Tell our team what you saw. Your contact details and exact location stay private." />
      <View style={{ backgroundColor: nativeColors.softYellow, borderRadius: 18, padding: 16, flexDirection: 'row', gap: 11 }}>
        <Text style={{ color: '#111111', fontSize: 13, lineHeight: 20, flex: 1 }}>
          Not an emergency service. Keep a safe distance from injured or aggressive animals and contact local emergency services if anyone is in immediate danger.
        </Text>
      </View>
      <View style={{ gap: 15 }}>
        <Text accessibilityRole="header" style={{ color: '#111111', fontSize: 20, fontWeight: '800' }}>Your details</Text>
        <FormField control={form.control} name="reporter_name" label="Your name" autoComplete="name" required />
        <FormField control={form.control} name="reporter_contact" label="Contact email or phone" autoCapitalize="none" required />
      </View>
      <View style={{ gap: 15 }}>
        <Text accessibilityRole="header" style={{ color: '#111111', fontSize: 20, fontWeight: '800' }}>What did you see?</Text>
        <FormField control={form.control} name="location_details" label="Where is the animal?"
          hint="An address or nearby landmark helps our team. This will not be published."
          placeholder="Street, barangay, and a nearby landmark" multiline required />
        <FormField control={form.control} name="description" label="What’s happening?"
          placeholder="Describe the animal, their condition, and when you saw them." multiline required />
        <Controller control={form.control} name="urgency" render={({ field }) => <Choices
          label="How urgent does it seem?" value={field.value} onChange={field.onChange}
          options={[{ value: 'low', label: 'No immediate concern' },
            { value: 'normal', label: 'Needs attention' }, { value: 'urgent', label: 'Urgent concern' }]} />} />
      </View>
      <View style={{ gap: 8 }}>
        <Text accessibilityRole="header" style={{ color: '#111111', fontSize: 20, fontWeight: '800' }}>Consent</Text>
        <Controller control={form.control} name="consent" render={({ field }) => <Check checked={field.value}
          onChange={field.onChange} label="I agree to share this information privately with authorized shelter staff so they can review and respond to my report." />} />
        {!!form.formState.errors.consent && <Notice tone="error">{form.formState.errors.consent.message}</Notice>}
      </View>
      <View style={{ gap: 12 }}>
        {!!submit.error && <Notice tone="error">{errorMessage(submit.error)}</Notice>}
        <Button loading={submit.isPending} fullWidth onPress={form.handleSubmit(data => submit.mutate(data))}>
          Send private report
        </Button>
        <Text style={{ color: nativeColors.secondary, fontSize: 12, lineHeight: 18 }}>
          Please report only what you observed. The shelter reviews reports manually based on its capacity.
        </Text>
      </View>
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
