import { useRef, useState } from 'react';
import { View } from 'react-native';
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

export default function ReportScreen() {
  const { user } = useAuth();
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
    },
  });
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
