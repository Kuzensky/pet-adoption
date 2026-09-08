import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { api, errorMessage } from '../pets/api';
import { isDemo } from '../../lib/supabase';
import {
  Page,
  TitleBlock,
  Body,
  Button,
  Card,
  Heading,
  Badge,
  Empty,
  Loading,
  ErrorState,
  Notice,
  Choices,
  styles,
} from '../../components/ui';
import { ActionDialog, type Action } from '../../components/ActionDialog';
import { ApplicationCards, Timeline } from '../applications/ApplicationCards';
import { colors } from '../../lib/theme';
import type { Assignment, Pet, Rescue, Role } from '../pets/types';

export default function DashboardScreen() {
  const { user, loading, signOut, demoLogin } = useAuth();
  const [tab, setTab] = useState('applications');
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState('');
  const staff = !!user?.roles.some((r) => r === 'staff' || r === 'admin');
  const admin = !!user?.roles.includes('admin');
  const volunteer = !!user?.roles.includes('volunteer');
  useEffect(() => {
    setTab(
      user?.roles.includes('admin')
        ? 'approvals'
        : user?.roles.includes('staff')
          ? 'pets'
          : user?.roles.includes('volunteer')
            ? 'assignments'
            : 'applications',
    );
  }, [user?.id]);
  if (loading)
    return (
      <Page>
        <Loading />
      </Page>
    );
  if (!user)
    return (
      <Page narrow>
        <Empty
          title="A place for your next chapter."
          body="Sign in to track your applications, review updates, or open your approved shelter workspace."
        >
          <Button href="/auth">Sign in</Button>
        </Empty>
      </Page>
    );
  const tabs = [
    ['applications', 'My applications'],
    ['reports', 'My reports'],
    ['notifications', 'Notifications'],
    ...(staff
      ? [
          ['pets', 'Shelter pets'],
          ['review', 'Application review'],
          ['triage', 'Rescue triage'],
        ]
      : []),
    ...(admin
      ? [
          ['approvals', 'Listing approvals'],
          ['people', 'People & access'],
          ['audit', 'Audit & delivery'],
        ]
      : []),
    ...(volunteer ? [['assignments', 'My assignments']] : []),
  ];
  return (
    <Page>
      <View style={[styles.row, { justifyContent: 'space-between', alignItems: 'flex-start' }]}>
        <TitleBlock
          eyebrow="YOUR KINDRED WORKSPACE"
          title={`Hello, ${user.name.split(' ')[0]}.`}
          subtitle="Small steps, thoughtful care, and a new beginning ahead."
        />
        <Button
          variant="ghost"
          onPress={() => void signOut().catch((e) => setError(errorMessage(e)))}
        >
          Sign out
        </Button>
      </View>
      <View style={styles.row}>
        {user.roles.map((r) => (
          <Badge key={r} value={r} />
        ))}
      </View>
      {!!error && <Notice tone="error">{error}</Notice>}
      {!!isDemo && (
        <Choices
          label="Demo persona — temporary sample workspace"
          value={user.roles[user.roles.length - 1]}
          options={['adopter', 'staff', 'admin', 'volunteer'].map((r) => ({ label: r, value: r }))}
          onChange={(r) => demoLogin(r as Role)}
        />
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
      >
        {tabs.map(([key, label]) => (
          <Button
            key={key}
            variant={key === tab ? 'primary' : 'secondary'}
            onPress={() => setTab(key)}
            small
          >
            {label}
          </Button>
        ))}
      </ScrollView>
      {tab === 'applications' && <ApplicationCards onAction={setAction} />}
      {tab === 'review' && staff && <ApplicationCards staff onAction={setAction} />}
      {(tab === 'pets' || tab === 'approvals') && staff && (
        <ListingQueue approvals={tab === 'approvals'} admin={admin} onAction={setAction} />
      )}
      {(tab === 'reports' || tab === 'triage') && (
        <RescueQueue staff={tab === 'triage' && staff} onAction={setAction} />
      )}
      {tab === 'people' && admin && <PeopleQueue onAction={setAction} />}
      {tab === 'assignments' && volunteer && <Assignments onAction={setAction} />}
      {tab === 'notifications' && <Notifications />}
      {tab === 'audit' && admin && <AuditPanel />}
      <ActionDialog action={action} onClose={() => setAction(null)} />
    </Page>
  );
}
function ListingQueue({
  approvals,
  admin,
  onAction,
}: {
  approvals: boolean;
  admin: boolean;
  onAction: (a: Action) => void;
}) {
  const query = useQuery({ queryKey: ['listings'], queryFn: () => api.listings() });
  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const pets = query.data?.filter((p) => !approvals || p.status === 'pending_review');
  return (
    <View style={{ gap: 20 }}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Heading level={2}>
          {approvals ? 'Ready for a careful look' : 'The shelter’s little residents'}
        </Heading>
        {!approvals && (
          <Button href="/staff/listings/new" icon="add">
            Intake a pet
          </Button>
        )}
      </View>
      {!pets?.length ? (
        <Empty
          title={approvals ? 'All caught up' : 'A fresh start for the shelter'}
          body={
            approvals
              ? 'Submitted listing drafts will appear here for administrator approval.'
              : 'Create an animal record and a listing draft to start the first adoption journey.'
          }
        />
      ) : (
        pets.map((p) => <ListingRow key={p.id} pet={p} admin={admin} onAction={onAction} />)
      )}
    </View>
  );
}
function ListingRow({
  pet: p,
  admin,
  onAction,
}: {
  pet: Pet;
  admin: boolean;
  onAction: (a: Action) => void;
}) {
  const [history, setHistory] = useState(false);
  const command = (command: string, title: string) => onAction({ command, id: p.id, title });
  return (
    <Card>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Heading level={3}>{p.name}</Heading>
        <View style={styles.row}>
          <Badge value={p.status || 'draft'} />
          <Badge value={p.availability} />
        </View>
      </View>
      <Body>
        {p.breed} · {p.age_label} · {p.media?.length ?? 0} photos
      </Body>
      {!!p.rejection_reason && <Notice>{p.rejection_reason}</Notice>}
      <View style={styles.row}>
        {['draft', 'published', 'rejected'].includes(p.status || '') && (
          <Button
            href={{ pathname: '/staff/listings/[id]', params: { id: p.id } }}
            small
            variant="secondary"
          >
            Edit listing & photos
          </Button>
        )}
        {p.status === 'draft' && (
          <Button
            small
            disabled={!p.media?.length}
            onPress={() =>
              command('submit_listing_for_review', 'Submit listing for administrator review')
            }
          >
            Submit for review
          </Button>
        )}
        {p.status === 'pending_review' && admin && (
          <>
            <Button small onPress={() => command('approve_listing', 'Approve this public listing')}>
              Approve listing
            </Button>
            <Button
              small
              variant="danger"
              onPress={() => command('reject_listing', 'Request listing changes')}
            >
              Reject listing
            </Button>
          </>
        )}
        {p.status === 'published' && (
          <Button
            small
            variant="ghost"
            onPress={() => command('archive_listing', 'Archive the public listing')}
          >
            Archive
          </Button>
        )}
        <Button small variant="ghost" onPress={() => setHistory(!history)}>
          {history ? 'Hide history' : 'View history'}
        </Button>
      </View>
      {p.status === 'pending_review' && admin && (
        <>
          <Body>{p.description}</Body>
          <Body>Care needs: {p.care_requirements}</Body>
          <Body>Temperament: {p.temperament.join(', ')}</Body>
          <ReviewPhotos pet={p} />
        </>
      )}
      {!!history && <Timeline type="listing" id={p.id} />}
    </Card>
  );
}
function ReviewPhotos({ pet }: { pet: Pet }) {
  const { Image } = require('react-native') as typeof import('react-native');
  return (
    <View style={styles.row}>
      {pet.media.map((m, i) => (
        <View key={m.path || i} style={{ width: 150, gap: 6 }}>
          <Image
            source={{ uri: m.url }}
            accessibilityLabel={m.alt_text}
            style={{ width: 150, height: 120, borderRadius: 10 }}
          />
          <Body style={{ fontSize: 11 }}>{m.alt_text}</Body>
        </View>
      ))}
    </View>
  );
}
function RescueQueue({ staff, onAction }: { staff: boolean; onAction: (a: Action) => void }) {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['rescues', user?.id], queryFn: () => api.rescues() });
  const profiles = useQuery({
    queryKey: ['profiles'],
    queryFn: () => api.profiles(),
    enabled: staff,
  });
  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const reports = query.data?.filter((r) => staff || r.reporter_id === user?.id);
  return (
    <View style={{ gap: 20 }}>
      <Heading level={2}>{staff ? 'Private rescue triage' : 'Your private reports'}</Heading>
      <Notice>
        Exact locations and reporter contacts are private. Staff can triage and respond manually, or
        offer an assignment to an approved volunteer.
      </Notice>
      {!reports?.length ? (
        <Empty
          title="No reports to show"
          body="Submitted reports will appear here. If an animal needs attention, use the private report form."
        >
          <Button href="/report" variant="secondary">
            Report an animal
          </Button>
        </Empty>
      ) : (
        reports.map((r) => (
          <RescueCard
            key={r.id}
            report={r}
            staff={staff}
            volunteers={
              profiles.data
                ?.filter((p) => p.memberships?.some((m) => m.role === 'volunteer'))
                .map((p) => ({ label: p.full_name, value: p.id })) ?? []
            }
            onAction={onAction}
          />
        ))
      )}
    </View>
  );
}
function RescueCard({
  report: r,
  staff,
  volunteers,
  onAction,
}: {
  report: Rescue;
  staff: boolean;
  volunteers: { label: string; value: string }[];
  onAction: (a: Action) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [volunteer, setVolunteer] = useState('');
  const command = (command: string, title: string) => onAction({ command, id: r.id, title });
  return (
    <Card>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <Heading level={3}>Report {r.id.slice(0, 8).toUpperCase()}</Heading>
        <View style={styles.row}>
          <Badge value={r.status} />
          <Badge value={r.urgency} />
        </View>
      </View>
      <Body>{r.description}</Body>
      <Body>Location: {r.location_details}</Body>
      {!!staff && (
        <Body>
          Reporter: {r.reporter_name} · {r.reporter_contact}
        </Body>
      )}
      <Body style={{ fontSize: 12 }}>Received {new Date(r.created_at).toLocaleString()}</Body>
      <View style={styles.row}>
        {!!staff && (
          <>
            {r.status === 'submitted' && (
              <Button
                small
                onPress={() => command('triage_rescue_report', 'Triage private report')}
              >
                Triage
              </Button>
            )}
            {r.status === 'triaged' && (
              <Button
                small
                onPress={() => command('start_rescue_response', 'Start a staff response')}
              >
                Start response
              </Button>
            )}
            {['triaged', 'in_progress'].includes(r.status) && (
              <Button
                small
                onPress={() => command('resolve_rescue_report', 'Resolve the rescue report')}
              >
                Resolve
              </Button>
            )}
            {!['resolved', 'closed'].includes(r.status) && (
              <Button
                small
                variant="danger"
                onPress={() => command('close_rescue_report', 'Close the rescue report')}
              >
                Close / invalid
              </Button>
            )}
          </>
        )}
        <Button small variant="ghost" onPress={() => setExpanded(!expanded)}>
          {expanded ? 'Hide timeline' : 'View timeline'}
        </Button>
      </View>
      {!!staff && r.status === 'triaged' && volunteers.length > 0 && (
        <>
          <Choices
            label="Offer to an approved volunteer"
            value={volunteer}
            onChange={setVolunteer}
            options={volunteers}
          />
          <Button
            small
            variant="secondary"
            disabled={!volunteer}
            onPress={() =>
              onAction({
                command: 'assign_rescue_report',
                id: r.id,
                title: 'Offer rescue assignment',
                description:
                  'Include known hazards, safe approach guidance, and how to contact shelter staff.',
                args: { p_volunteer_id: volunteer },
              })
            }
          >
            Assign volunteer
          </Button>
        </>
      )}
      {!!expanded && <Timeline type="rescue" id={r.id} />}
    </Card>
  );
}
function Assignments({ onAction }: { onAction: (a: Action) => void }) {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['assignments', user?.id], queryFn: () => api.assignments() });
  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const assignments = query.data?.filter((a) => a.volunteer_id === user?.id);
  return (
    <View style={{ gap: 20 }}>
      <Notice>
        Accept only assignments you can safely handle. Exact locations are shared after acceptance.
        Contact shelter staff if you need help; do not enter private property without permission.
      </Notice>
      {!assignments?.length ? (
        <Empty
          title="You’re ready to lend a hand."
          body="When staff offer an assignment, you’ll find its safety instructions and accept or decline actions here."
        />
      ) : (
        assignments.map((a) => <AssignmentCard key={a.id} assignment={a} onAction={onAction} />)
      )}
    </View>
  );
}
function AssignmentCard({
  assignment: a,
  onAction,
}: {
  assignment: Assignment;
  onAction: (a: Action) => void;
}) {
  const location = useQuery({
    queryKey: ['assignmentLocation', a.id, a.status],
    queryFn: () =>
      api.command('get_assignment_location', { p_id: a.id }) as Promise<
        { location_details: string; description: string }[]
      >,
    enabled: a.status === 'accepted',
  });
  return (
    <Card>
      <Heading level={3}>Rescue assignment {a.id.slice(0, 8)}</Heading>
      <Badge value={a.status} />
      <Body>{a.safety_instructions}</Body>
      {a.status === 'accepted' &&
        (location.error ? (
          <ErrorState error={location.error} />
        ) : (
          location.data?.map((l, i) => (
            <Notice key={i}>
              Private location: {l.location_details}
              {'\n'}
              {l.description}
            </Notice>
          ))
        ))}
      <View style={styles.row}>
        {(a.status === 'offered'
          ? ['accept', 'decline']
          : a.status === 'accepted'
            ? ['progress', 'complete']
            : []
        ).map((action) => (
          <Button
            key={action}
            variant={action === 'decline' ? 'secondary' : 'primary'}
            small
            onPress={() =>
              onAction({
                command:
                  action === 'progress' ? 'record_assignment_progress' : `${action}_assignment`,
                id: a.id,
                title: `${action.charAt(0).toUpperCase() + action.slice(1)} assignment`,
              })
            }
          >
            {action === 'progress'
              ? 'Record progress'
              : action === 'complete'
                ? 'Complete & record outcome'
                : action === 'accept'
                  ? 'Accept assignment'
                  : 'Decline'}
          </Button>
        ))}
      </View>
      <Timeline type="assignment" id={a.id} />
    </Card>
  );
}
function Notifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const query = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => api.notifications(),
  });
  if (query.isLoading) return <Loading />;
  if (query.error) return <ErrorState error={query.error} />;
  const rows = query.data?.filter((n) => n.user_id === user?.id);
  return (
    <View style={{ gap: 16 }}>
      {!!error && <Notice tone="error">{error}</Notice>}
      {!rows?.length ? (
        <Empty
          title="A quiet moment"
          body="Application decisions, rescue updates, and access changes will appear here."
        />
      ) : (
        rows.map((n) => (
          <Card key={n.id}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Heading level={3}>{n.title}</Heading>
              {!n.read_at && <Badge value="new" />}
            </View>
            <Body>{n.body}</Body>
            <Body style={{ fontSize: 12 }}>{new Date(n.created_at).toLocaleString()}</Body>
            {!n.read_at && (
              <Button
                small
                variant="ghost"
                onPress={() =>
                  void api
                    .command('mark_notification_read', { p_id: n.id })
                    .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
                    .catch((e) => setError(errorMessage(e)))
                }
              >
                Mark as read
              </Button>
            )}
          </Card>
        ))
      )}
    </View>
  );
}
function PeopleQueue({ onAction }: { onAction: (a: Action) => void }) {
  const profiles = useQuery({ queryKey: ['profiles'], queryFn: () => api.profiles() });
  const requests = useQuery({ queryKey: ['roleRequests'], queryFn: () => api.roleRequests() });
  const [role, setRole] = useState('staff');
  if (profiles.isLoading || requests.isLoading) return <Loading />;
  if (profiles.error || requests.error)
    return <ErrorState error={profiles.error || requests.error} />;
  return (
    <View style={{ gap: 20 }}>
      <Heading level={2}>Volunteer requests</Heading>
      {requests.data?.filter((r) => r.status === 'pending').length ? (
        requests.data
          .filter((r) => r.status === 'pending')
          .map((r) => (
            <Card key={r.id}>
              <Heading level={3}>
                {profiles.data?.find((p) => p.id === r.user_id)?.full_name || 'Adopter'}
              </Heading>
              <Body>{r.reason}</Body>
              <View style={styles.row}>
                {[true, false].map((approve) => (
                  <Button
                    key={String(approve)}
                    small
                    variant={approve ? 'primary' : 'danger'}
                    onPress={() =>
                      onAction({
                        command: 'decide_role_request',
                        id: r.id,
                        title: approve ? 'Approve volunteer access' : 'Reject volunteer request',
                        args: { p_approve: approve },
                      })
                    }
                  >
                    {approve ? 'Approve' : 'Reject'}
                  </Button>
                ))}
              </View>
            </Card>
          ))
      ) : (
        <Body>No pending volunteer requests.</Body>
      )}
      <Heading level={2}>Shelter access</Heading>
      <Notice>
        Grant privileged access only after verifying the person with your shelter. A user can have
        multiple roles. Revocations take effect on the next backend request.
      </Notice>
      <Choices
        label="Role to manage"
        value={role}
        onChange={setRole}
        options={['volunteer', 'staff', 'admin'].map((r) => ({ label: r, value: r }))}
      />
      {profiles.data?.map((p) => (
        <Card key={p.id}>
          <Heading level={3}>{p.full_name}</Heading>
          <Body style={{ fontSize: 11 }}>Account: {p.id}</Body>
          <View style={styles.row}>
            {p.memberships?.map((m) => (
              <Badge key={m.role} value={m.role} />
            ))}
          </View>
          <Button
            variant="secondary"
            small
            onPress={() =>
              onAction({
                command: 'set_member_role',
                title: `${p.memberships?.some((m) => m.role === role) ? 'Revoke' : 'Grant'} ${role} access for ${p.full_name}`,
                args: {
                  p_user_id: p.id,
                  p_role: role,
                  p_grant: !p.memberships?.some((m) => m.role === role),
                },
              })
            }
          >
            {p.memberships?.some((m) => m.role === role) ? 'Revoke' : 'Grant'} {role} access
          </Button>
        </Card>
      ))}
    </View>
  );
}
function AuditPanel() {
  const audit = useQuery({ queryKey: ['audit'], queryFn: () => api.audit() });
  const health = useQuery({
    queryKey: ['delivery'],
    queryFn: () =>
      api.command('get_delivery_health', {}) as Promise<
        { pending: number; failed: number; delivered: number }[]
      >,
  });
  return (
    <View style={{ gap: 20 }}>
      <Heading level={2}>Notification delivery</Heading>
      {health.error ? (
        <ErrorState error={health.error} />
      ) : (
        health.data?.map((h, i) => (
          <Card key={i}>
            <Body>
              {h.pending} queued · {h.failed} failed · {h.delivered} delivered
            </Body>
            <Body>
              In-app updates remain available even when email delivery is delayed. Delivery retries
              run separately from adoption decisions.
            </Body>
          </Card>
        ))
      )}
      <Heading level={2}>Sensitive action audit</Heading>
      {audit.isLoading ? (
        <Loading />
      ) : audit.error ? (
        <ErrorState error={audit.error} />
      ) : !audit.data?.length ? (
        <Body>No sensitive actions recorded yet.</Body>
      ) : (
        audit.data.map((a) => (
          <Card key={a.id}>
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Badge value={a.action} />
              <Body style={{ fontSize: 11 }}>{new Date(a.created_at).toLocaleString()}</Body>
            </View>
            <Body>
              {a.entity_type} · {a.entity_id.slice(0, 8)}
            </Body>
            <Body style={{ fontSize: 11 }}>
              Actor: {a.actor_id ?? 'System / private report intake'}
            </Body>
          </Card>
        ))
      )}
    </View>
  );
}
