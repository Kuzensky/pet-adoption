import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../pets/api';
import type { Application } from '../pets/types';
import { useAuth } from '../auth/provider';
import {
  Badge,
  Body,
  Button,
  Card,
  Empty,
  ErrorState,
  Heading,
  Loading,
  styles,
} from '../../components/ui';
import type { Action } from '../../components/ActionDialog';
export function Timeline({ type, id }: { type: string; id: string }) {
  const query = useQuery({ queryKey: ['history', type, id], queryFn: () => api.history(type, id) });
  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  return (
    <View style={{ gap: 16 }}>
      {query.data?.map((h) => (
        <View
          key={h.id}
          style={{ borderLeftWidth: 2, borderLeftColor: '#CBD7C4', paddingLeft: 16, gap: 5 }}
        >
          <Badge value={h.new_state} />
          <Body>{h.reason}</Body>
          <Body style={{ fontSize: 11 }}>{new Date(h.created_at).toLocaleString()}</Body>
        </View>
      ))}
    </View>
  );
}
export function ApplicationCards({
  staff = false,
  onAction,
}: {
  staff?: boolean;
  onAction: (a: Action) => void;
}) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['applications', user?.id, staff],
    queryFn: () => api.applications(),
  });
  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const applications = query.data?.filter((a) => staff || a.adopter_id === user?.id);
  if (!applications?.length)
    return (
      <Empty
        title={staff ? 'The review queue is clear' : 'Your story is still being written.'}
        body={
          staff
            ? 'New adoption applications will appear here for human review.'
            : 'Find a companion and submit an application. This is where you’ll follow every step.'
        }
      >
        {!staff && (
          <Button href="/pets" icon="paw-outline">
            Meet the pets
          </Button>
        )}
      </Empty>
    );
  return (
    <View style={{ gap: 20 }}>
      {applications.map((a) => (
        <ApplicationCard key={a.id} application={a} staff={staff} onAction={onAction} />
      ))}
    </View>
  );
}
function ApplicationCard({
  application: a,
  staff,
  onAction,
}: {
  application: Application;
  staff: boolean;
  onAction: (a: Action) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const command = (name: string, title: string) => onAction({ command: name, id: a.id, title });
  return (
    <Card>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Heading level={3}>{a.pet_name || 'Adoption application'}</Heading>
        <Badge value={a.status} />
      </View>
      <Body style={{ fontSize: 12 }}>
        Applied {new Date(a.created_at).toLocaleDateString()} · Ref {a.id.slice(0, 8)}
      </Body>
      {!!a.interview_at && (
        <Card>
          <Heading level={3}>Your interview</Heading>
          <Body>{new Date(a.interview_at).toLocaleString()}</Body>
          <Body>{a.interview_details}</Body>
        </Card>
      )}
      <View style={styles.row}>
        <Button variant="secondary" small onPress={() => setExpanded(!expanded)}>
          {expanded ? 'Hide details' : 'View details & timeline'}
        </Button>
        {!staff && ['submitted', 'under_review', 'interview', 'approved'].includes(a.status) && (
          <Button
            variant="ghost"
            small
            onPress={() => command('withdraw_application', 'Withdraw application')}
          >
            Withdraw
          </Button>
        )}
        {!!staff && (
          <>
            {a.status === 'submitted' && (
              <Button
                small
                onPress={() => command('start_application_review', 'Start application review')}
              >
                Start review
              </Button>
            )}
            {['under_review', 'interview'].includes(a.status) && (
              <Button
                small
                variant="secondary"
                onPress={() => command('schedule_application_interview', 'Arrange an interview')}
              >
                {a.status === 'interview' ? 'Reschedule interview' : 'Schedule interview'}
              </Button>
            )}
            {a.status === 'interview' && (
              <Button
                small
                onPress={() => command('approve_application', 'Approve and reserve the pet')}
              >
                Review checklist & approve
              </Button>
            )}
            {['submitted', 'under_review', 'interview'].includes(a.status) && (
              <Button
                small
                variant="danger"
                onPress={() => command('reject_application', 'Record application rejection')}
              >
                Reject
              </Button>
            )}
            {a.status === 'approved' && (
              <>
                <Button
                  small
                  onPress={() => command('complete_placement', 'Confirm the completed handover')}
                >
                  Complete placement
                </Button>
                <Button
                  small
                  variant="danger"
                  onPress={() => command('fail_placement', 'Release the reservation')}
                >
                  Placement failed
                </Button>
              </>
            )}
          </>
        )}
      </View>
      {!!expanded && (
        <View style={{ gap: 20 }}>
          {Object.entries(a.answers)
            .filter(([key]) => key !== 'consent')
            .map(([key, value]) => (
              <View key={key} style={{ gap: 5 }}>
                <Heading level={3}>{key.replaceAll('_', ' ')}</Heading>
                <Body>{String(value)}</Body>
              </View>
            ))}
          <Heading level={3}>Application timeline</Heading>
          <Timeline type="application" id={a.id} />
        </View>
      )}
    </Card>
  );
}
