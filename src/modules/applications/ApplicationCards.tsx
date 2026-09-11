import { useState } from 'react';
import { Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { api } from '../pets/api';
import type { Application } from '../pets/types';
import { useAuth } from '../auth/provider';
import {
  Badge,
  Body,
  Button,
  Card,
  CardHeader,
  Empty,
  ErrorState,
  Heading,
  SectionHeader,
  SkeletonList,
  statusTone,
  styles,
} from '../../components/ui';
import { colors, radius, space } from '../../lib/theme';
import type { Action } from '../../components/ActionDialog';

export function Timeline({ type, id }: { type: string; id: string }) {
  const query = useQuery({ queryKey: ['history', type, id], queryFn: () => api.history(type, id) });
  if (query.isLoading) return <SkeletonList rows={1} />;
  if (query.error) return <ErrorState error={query.error} />;
  if (!query.data?.length) return null;
  return (
    <View
      style={{
        gap: space.lg,
        paddingTop: space.lg,
        borderTopWidth: 1,
        borderTopColor: colors.line,
      }}
    >
      {query.data.map((h) => (
        <View key={h.id} style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ alignItems: 'center', width: 10 }}>
            <View
              style={{
                width: 9,
                height: 9,
                borderRadius: radius.pill,
                backgroundColor: colors.primary,
                marginTop: 5,
              }}
            />
            <View style={{ flex: 1, width: 2, backgroundColor: colors.line, marginTop: 4 }} />
          </View>
          <View style={{ gap: 5, flex: 1, paddingBottom: space.sm }}>
            <Badge value={h.new_state} />
            <Body style={{ fontSize: 14 }}>{h.reason}</Body>
            <Text style={{ fontSize: 11, color: colors.muted }}>
              {new Date(h.created_at).toLocaleString()}
            </Text>
          </View>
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
  if (query.isLoading) return <SkeletonList />;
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
  const open = applications.filter(
    (a) => !['placement_completed', 'rejected', 'withdrawn', 'placement_failed'].includes(a.status),
  ).length;
  return (
    <View style={{ gap: space.xl }}>
      <SectionHeader
        title={staff ? 'Applications to review' : 'Your adoption journeys'}
        count={open}
        countLabel="in progress"
        tone={open ? 'info' : 'neutral'}
      />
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
  const tone = statusTone(a.status);
  return (
    <Card tone={tone === 'neutral' ? undefined : tone}>
      <CardHeader
        title={a.pet_name || 'Adoption application'}
        meta={`Applied ${new Date(a.created_at).toLocaleDateString()} · Ref ${a.id.slice(0, 8)}`}
        badges={<Badge value={a.status} />}
      />
      {!!a.interview_at && (
        <View
          style={{
            backgroundColor: colors.primarySoft,
            borderWidth: 1,
            borderColor: colors.primaryBorder,
            borderRadius: radius.md,
            padding: space.lg,
            gap: 4,
          }}
        >
          <Heading level={3}>Your interview</Heading>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.primaryHover }}>
            {new Date(a.interview_at).toLocaleString()}
          </Text>
          <Body style={{ fontSize: 14 }}>{a.interview_details}</Body>
        </View>
      )}
      <View style={[styles.row, { gap: space.sm }]}>
        <Button
          variant="secondary"
          small
          icon={expanded ? 'chevron-up' : 'chevron-down'}
          onPress={() => setExpanded(!expanded)}
        >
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
                  variant="success"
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
        <View style={{ gap: space.lg }}>
          <View
            style={{
              gap: space.lg,
              paddingTop: space.lg,
              borderTopWidth: 1,
              borderTopColor: colors.line,
            }}
          >
            {Object.entries(a.answers)
              .filter(([key]) => key !== 'consent')
              .map(([key, value]) => (
                <View key={key} style={{ gap: 4 }}>
                  <Text style={[styles.overline, { color: colors.muted }]}>
                    {key.replaceAll('_', ' ').toUpperCase()}
                  </Text>
                  <Body style={{ fontSize: 14, color: colors.ink }}>{String(value)}</Body>
                </View>
              ))}
          </View>
          <Heading level={3}>Application timeline</Heading>
          <Timeline type="application" id={a.id} />
        </View>
      )}
    </Card>
  );
}
