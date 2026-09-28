import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../pets/api';
import { useAuth } from '../auth/provider';
import {
  Page,
  TitleBlock,
  Card,
  CardHeader,
  Heading,
  Body,
  Notice,
  Field,
  Button,
  Badge,
} from '../../components/ui';
import { space } from '../../lib/theme';
import { useToast } from '../../components/ToastProvider';

export default function VolunteerScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [reason, setReason] = useState('');
  const query = useQueryClient();
  const requests = useQuery({
    queryKey: ['roleRequests', user?.id],
    queryFn: () => api.roleRequests(),
    enabled: !!user,
  });
  const request = useMutation({
    mutationFn: () => api.command('request_volunteer_access', { p_reason: reason }, user?.id),
    onSuccess: () => {
      void query.invalidateQueries({ queryKey: ['roleRequests'] });
      if (Platform.OS !== 'web') showToast({ title: 'Interest sent', message: 'The shelter team will review it.', tone: 'success' });
    },
    onError: (error) => {
      if (Platform.OS !== 'web') showToast({ title: 'Could not send interest', message: errorMessage(error), tone: 'error' });
    },
  });
  const mine = requests.data?.filter((r) => r.user_id === user?.id) ?? [];
  return (
    <Page narrow>
      <TitleBlock
        eyebrow="KINDNESS LOOKS GOOD ON YOU"
        title="A little time. A real difference."
        subtitle="Support the shelter’s work as an approved volunteer. Our team will discuss your availability, experience, and the work you can safely help with."
      />
      <Card>
        <Heading level={2}>Start with a conversation.</Heading>
        <Body>
          Volunteers receive assignments from shelter staff. You can accept or decline an offered
          case, review safety instructions, and share progress. Never enter private property or
          approach an animal beyond your training.
        </Body>
        <Notice tone="attention">
          Submitting interest does not grant volunteer access. An administrator reviews each request
          before enabling the volunteer dashboard.
        </Notice>
        {user?.roles.includes('volunteer') ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button href="/dashboard" icon="hand-left-outline">
              Open your volunteer dashboard
            </Button>
          </View>
        ) : !user ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button href={{ pathname: '/auth', params: { next: '/volunteer' } }}>
              Sign in to express interest
            </Button>
          </View>
        ) : (
          <View style={{ gap: space.lg }}>
            {mine.map((r) => (
              <Card key={r.id} tone={r.status === 'pending' ? 'attention' : 'info'}>
                <CardHeader
                  title="Your volunteer request"
                  meta={`Sent ${new Date(r.created_at).toLocaleDateString()}`}
                  badges={<Badge value={r.status} />}
                />
                <Body style={{ fontSize: 14 }}>{r.reason}</Body>
              </Card>
            ))}
            {request.isSuccess ? (
              <Notice tone="success">Your interest has been sent to the shelter team.</Notice>
            ) : (
              <>
                <Field
                  label="Why would you like to volunteer?"
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  required
                  hint="At least 20 characters."
                  placeholder="Your availability, experience, and how you’d like to help…"
                />
                {!!request.error && <Notice tone="error">{errorMessage(request.error)}</Notice>}
                <View style={{ alignItems: 'flex-start' }}>
                  <Button
                    disabled={reason.trim().length < 20 || mine.some((r) => r.status === 'pending')}
                    loading={request.isPending}
                    onPress={() => request.mutate()}
                  >
                    Send volunteer interest
                  </Button>
                </View>
              </>
            )}
          </View>
        )}
      </Card>
    </Page>
  );
}
