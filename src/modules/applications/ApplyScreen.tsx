import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { applicationSchema, type ApplicationInput } from '../pets/schemas';
import { api, errorMessage } from '../pets/api';
import { useAuth } from '../auth/provider';
import {
  Page,
  TitleBlock,
  Notice,
  Card,
  Eyebrow,
  FormField,
  Check,
  Button,
  Body,
  Heading,
  Empty,
  Loading,
  ErrorState,
} from '../../components/ui';
import { space } from '../../lib/theme';
import { useToast } from '../../components/ToastProvider';

export default function ApplyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, loading } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const key = useRef(Crypto.randomUUID());
  const [done, setDone] = useState('');
  const pet = useQuery({ queryKey: ['pets', id], queryFn: () => api.pets({}, id) });
  const form = useForm<ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      home: '',
      experience: '',
      care_plan: '',
      contact: user?.email ?? '',
      consent: false,
    },
  });
  const mutation = useMutation({
    mutationFn: (data: ApplicationInput) => api.submitApplication(id, data, key.current, user!.id),
    onSuccess: (appId) => {
      setDone(appId);
      void queryClient.invalidateQueries();
      if (Platform.OS !== 'web') showToast({ title: 'Application sent', message: 'Your shelter team will review it.', tone: 'success' });
    },
    onError: (error) => {
      if (Platform.OS !== 'web') showToast({ title: 'Could not send application', message: errorMessage(error), tone: 'error' });
    },
  });
  if (loading || pet.isLoading)
    return (
      <Page>
        <Loading />
      </Page>
    );
  if (!user)
    return (
      <Page narrow>
        <Empty
          title="Let’s start with an introduction"
          body="Sign in or create an adopter account to apply and follow your adoption journey."
        >
          <Button href={{ pathname: '/auth', params: { next: `/pets/${id}/apply` } }}>
            Sign in to apply
          </Button>
        </Empty>
      </Page>
    );
  if (done)
    return (
      <Page narrow>
        <Empty
          title="A new beginning starts here."
          body="Your application is with our shelter team. Follow its progress and any next steps in your dashboard."
        >
          <Button href="/dashboard">View my applications</Button>
        </Empty>
      </Page>
    );
  if (pet.error)
    return (
      <Page>
        <ErrorState error={pet.error} />
      </Page>
    );
  if (!pet.data?.[0] || pet.data[0].availability !== 'in_care')
    return (
      <Page>
        <Empty
          title="Applications are currently closed"
          body="This pet is no longer available for new applications."
        >
          <Button href="/pets">Browse pets</Button>
        </Empty>
      </Page>
    );
  return (
    <Page narrow>
      <TitleBlock
        eyebrow="A CONVERSATION, NOT A COMPETITION"
        title={`A home for ${pet.data[0].name}.`}
        subtitle="Tell us about the life you’d share. There is no automated score; a person on our shelter team will review your application."
      />
      <Notice>
        Your answers and contact details are visible only to you and authorized shelter staff.
      </Notice>

      <Card>
        <Eyebrow>1 OF 3 · CONTACT</Eyebrow>
        <Heading level={2}>How can we reach you?</Heading>
        <FormField
          control={form.control}
          name="contact"
          label="Contact email or phone"
          autoCapitalize="none"
          required
        />
      </Card>

      <Card>
        <Eyebrow>2 OF 3 · YOUR HOME</Eyebrow>
        <Heading level={2}>About your home</Heading>
        <FormField
          control={form.control}
          name="home"
          label="Tell us about your home"
          placeholder="Your living space, household members, and any other pets…"
          multiline
          required
        />
        <FormField
          control={form.control}
          name="experience"
          label="What is your experience with pets?"
          placeholder="First-time adopters are welcome. Tell us what you know and where you’d like support."
          multiline
          required
        />
        <FormField
          control={form.control}
          name="care_plan"
          label="How would you care for your new companion?"
          placeholder="Daily routine, time alone, exercise, and veterinary care…"
          multiline
          required
        />
      </Card>

      <Card>
        <Eyebrow>3 OF 3 · REVIEW AND CONSENT</Eyebrow>
        <Heading level={2}>Your consent</Heading>
        <Controller
          control={form.control}
          name="consent"
          render={({ field }) => (
            <Check
              checked={field.value}
              onChange={field.onChange}
              label="I understand the shelter will review these answers and contact me about my application. I have read the privacy information."
            />
          )}
        />
        {!!form.formState.errors.consent && (
          <Notice tone="error">{form.formState.errors.consent.message}</Notice>
        )}
        <View style={{ alignItems: 'flex-start' }}>
          <Button href="/privacy" variant="ghost" small icon="document-text-outline">
            Read privacy information
          </Button>
        </View>
      </Card>

      <View style={{ gap: space.md }}>
        {!!mutation.error && <Notice tone="error">{errorMessage(mutation.error)}</Notice>}
        <Button
          loading={mutation.isPending}
          fullWidth
          onPress={form.handleSubmit((data) => mutation.mutate(data))}
        >
          Submit application
        </Button>
        <Body style={{ fontSize: 12, lineHeight: 19 }}>
          Submitting does not reserve a pet. A reservation begins after staff approval; adoption is
          final only when handover is complete.
        </Body>
      </View>
    </Page>
  );
}
