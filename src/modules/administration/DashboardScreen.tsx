import { useEffect, useRef, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { api, errorMessage } from '../pets/api';
import {
  Page,
  Body,
  Button,
  Card,
  CardHeader,
  Badge,
  DataTable,
  Empty,
  Loading,
  SkeletonList,
  ErrorState,
  Notice,
  Choices,
  SectionHeader,
  styles,
  type Column,
} from '../../components/ui';
import { Workspace, WorkspaceBanner } from '../../components/Workspace';
import { ActionDialog, type Action } from '../../components/ActionDialog';
import { ApplicationCards, Timeline } from '../applications/ApplicationCards';
import { AdoptionNextSteps } from '../applications/AdoptionNextSteps';
import { colors, radius, space } from '../../lib/theme';
import { useTheme } from '../../lib/appearance';
import { dashboardGroups, defaultView, views, workspaceLinks } from './navigation';
import type { Assignment, Audit, Pet, Profile, Rescue, Role } from '../pets/types';

export default function DashboardScreen() {
  // Repaint the workspace when the palette changes (its parts read the shared tokens).
  useTheme();
  const { user, loading, signOut, demoDataEnabled, activeShelterId } = useAuth();
  // `view` lets the listing editor's sidebar return to the section it came
  // from. Without it the dashboard opens on the role default, as before.
  const params = useLocalSearchParams<{ view?: string }>();
  const seeded = useRef(!!(params.view && views[params.view]));
  const [tab, setTab] = useState(seeded.current ? params.view! : 'applications');
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState('');
  const staff = !!user?.roles.some((r) => r === 'staff' || r === 'admin');
  const admin = !!user?.roles.includes('admin');
  const volunteer = !!user?.roles.includes('volunteer');
  // Names the shelter every staff queue below is scoped to.
  const shelters = useQuery({ queryKey: ['shelters', demoDataEnabled ? 'demo' : 'live'], queryFn: () => api.shelters(), enabled: staff });
  const activeShelter = shelters.data?.find(s => s.id === activeShelterId);
  useEffect(() => {
    if (seeded.current) {
      seeded.current = false;
      return;
    }
    setTab(defaultView(user?.roles ?? []));
  }, [user?.id, user?.roles.join(',')]);
  useEffect(() => {
    if (params.view && views[params.view]) setTab(params.view);
  }, [params.view]);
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

  const view = views[tab] ?? views.applications;

  return (
    <Workspace
      title={view.title}
      subtitle={view.subtitle}
      groups={dashboardGroups(user.roles)}
      links={workspaceLinks}
      activeKey={tab}
      onNavigate={setTab}
      account={{
        name: user.name,
        email: user.email,
        roles: user.roles,
        onSignOut: () => void signOut().catch((e) => setError(errorMessage(e))),
      }}
      banner={
        staff || demoDataEnabled || error ? (
          <WorkspaceBanner>
            <View style={{ gap: space.md }}>
              {staff && (
                <View accessible accessibilityLabel={`Active shelter: ${activeShelter?.name ?? 'none selected'}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.surface,
                    borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: space.lg }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Body style={{ fontSize: 12 }}>{admin ? 'Administrator' : 'Staff'} workspace{demoDataEnabled ? ' · Project demo' : ''}</Body>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>
                      {activeShelter?.name ?? (shelters.isPending ? 'Loading shelter…' : 'No shelter selected')}
                    </Text>
                  </View>
                  <Button href="/settings" variant="ghost" small>Switch</Button>
                </View>
              )}
              {!!error && <Notice tone="error">{error}</Notice>}
              {demoDataEnabled && (
                <View
                  style={{
                    backgroundColor: colors.highlightSoft,
                    borderWidth: 1,
                    borderColor: colors.highlightBorder,
                    borderRadius: radius.md,
                    padding: space.lg,
                  }}
                >
                  <Body>Project demo data is active. Change roles or return to live data from Settings.</Body>
                </View>
              )}
            </View>
          </WorkspaceBanner>
        ) : null
      }
    >
      {staff && <Button href={{pathname:'/chat',params:{staff:'1'}}} variant="secondary" icon="chatbubble-ellipses-outline">Open shelter inbox</Button>}
      {staff && <WorkspaceTaskSummary admin={admin} onNavigate={setTab} />}
      {staff && <AdoptionNextSteps staff/>}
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
      {admin&&<Button href="/staff/shelter" variant="secondary">Edit active shelter public profile</Button>}
      {tab === 'notifications' && <Notifications />}
      {tab === 'audit' && admin && <AuditPanel />}
      <ActionDialog action={action} onClose={() => setAction(null)} />
    </Workspace>
  );
}

function WorkspaceTaskSummary({ admin, onNavigate }: { admin: boolean; onNavigate: (view: string) => void }) {
  const {user,activeShelterId,demoDataEnabled}=useAuth();
  const listings = useQuery({ queryKey: ['listings'], queryFn: api.listings });
  const applications = useQuery({ queryKey: ['applications',demoDataEnabled?'demo':'live',user?.id,activeShelterId,'staff'],
    queryFn:()=>api.applications(activeShelterId??undefined) });
  const rescues = useQuery({ queryKey: ['rescues',demoDataEnabled?'demo':'live',user?.id,activeShelterId,'staff'], queryFn: () => api.rescues(activeShelterId??undefined) });
  const loading = listings.isLoading || applications.isLoading || rescues.isLoading;
  const failed = listings.error || applications.error || rescues.error;
  const queues = [
    { label: 'Application review', count: applications.data?.filter(a => ['submitted', 'under_review', 'interview'].includes(a.status)).length, view: 'review' },
    { label: 'Rescue triage', count: rescues.data?.filter(r => ['submitted', 'triaged'].includes(r.status)).length, view: 'triage' },
    { label: admin ? 'Listing approvals' : 'Listing drafts', count: listings.data?.filter(p => admin ? p.status === 'pending_review' : ['draft', 'rejected'].includes(p.status || '')).length, view: admin ? 'approvals' : 'pets' },
  ];
  return <View style={{ gap: space.md }}>
    <SectionHeader title="Shelter tasks" subtitle="Live queues for the roles approved on your account." />
    {loading ? <Loading /> : failed ? <Body>Queue counts are unavailable. Open a workspace section to try again.</Body> :
      <View style={{ flexDirection: 'row', gap: space.md, flexWrap: 'wrap' }}>
        {queues.map(queue => <Card key={queue.view} style={{ flexGrow: 1, flexBasis: 180, gap: space.sm }}>
          <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 20 }}>{queue.count}</Text>
          <Body style={{ fontSize: 13 }}>{queue.label}</Body>
          <Button variant="ghost" small onPress={() => onNavigate(queue.view)}>Open queue</Button>
        </Card>)}
      </View>}
  </View>;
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
  if (query.isLoading) return <SkeletonList />;
  if (query.error) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const pets = query.data?.filter((p) => !approvals || p.status === 'pending_review');
  return (
    <View style={{ gap: space.xl }}>
      <SectionHeader
        title={approvals ? 'Ready for a careful look' : 'The shelter’s little residents'}
        count={pets?.length ?? 0}
        countLabel={approvals ? 'awaiting approval' : 'in the shelter'}
        tone={approvals && pets?.length ? 'attention' : 'neutral'}
        actions={
          approvals ? undefined : (
            <Button href="/staff/listings/new" icon="add">
              Intake a pet
            </Button>
          )
        }
      />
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
      <CardHeader
        title={p.name}
        meta={`${p.breed} · ${p.age_label} · ${p.media?.length ?? 0} photos`}
        badges={
          <>
            <Badge value={p.status || 'draft'} />
            <Badge value={p.availability} />
          </>
        }
      />
      {!!p.rejection_reason && <Notice tone="attention">{p.rejection_reason}</Notice>}
      {p.status === 'pending_review' && admin && (
        <View style={{ gap: space.md }}>
          <Body style={{ fontSize: 14 }}>{p.description}</Body>
          <Body style={{ fontSize: 14 }}>Care needs: {p.care_requirements}</Body>
          <Body style={{ fontSize: 14 }}>Temperament: {p.temperament.join(', ')}</Body>
          <ReviewPhotos pet={p} />
        </View>
      )}
      <View style={[styles.row, { gap: space.sm }]}>
        {['draft', 'published', 'rejected'].includes(p.status || '') && (
          <Button
            href={{ pathname: '/staff/listings/[id]', params: { id: p.id } }}
            small
            variant="secondary"
            icon="create-outline"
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
            <Button
              small
              variant="success"
              onPress={() => command('approve_listing', 'Approve this public listing')}
            >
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
            variant="secondary"
            onPress={() => command('archive_listing', 'Archive the public listing')}
          >
            Archive
          </Button>
        )}
        <Button
          small
          variant="ghost"
          icon={history ? 'chevron-up' : 'chevron-down'}
          onPress={() => setHistory(!history)}
        >
          {history ? 'Hide history' : 'View history'}
        </Button>
      </View>
      {!!history && <Timeline type="listing" id={p.id} />}
    </Card>
  );
}

function ReviewPhotos({ pet }: { pet: Pet }) {
  return (
    <View style={[styles.row, { alignItems: 'flex-start' }]}>
      {pet.media.map((m, i) => (
        <View key={m.path || i} style={{ width: 148, gap: 6 }}>
          <Image
            source={{ uri: m.url }}
            accessibilityLabel={m.alt_text}
            style={{
              width: 148,
              aspectRatio: 4 / 3,
              borderRadius: radius.md,
              backgroundColor: colors.surfaceAlt,
            }}
          />
          <Body style={{ fontSize: 11, lineHeight: 16 }}>{m.alt_text}</Body>
        </View>
      ))}
    </View>
  );
}

function RescueQueue({ staff, onAction }: { staff: boolean; onAction: (a: Action) => void }) {
  const { user, activeShelterId, demoDataEnabled } = useAuth();
  const query = useQuery({ queryKey: ['rescues',demoDataEnabled?'demo':'live',user?.id,staff?activeShelterId:'mine'], queryFn: () => api.rescues(staff?activeShelterId??undefined:undefined) });
  const profiles = useQuery({
    queryKey: ['shelterVolunteers',demoDataEnabled?'demo':'live',user?.id,activeShelterId],
    queryFn: () => api.shelterVolunteers(activeShelterId!),
    enabled: staff && !!activeShelterId,
  });
  if (query.isLoading) return <SkeletonList />;
  if (query.error) return <ErrorState error={query.error} />;
  const reports = query.data?.filter((r) => staff || r.reporter_id === user?.id);
  const open = reports?.filter((r) => !['resolved', 'closed'].includes(r.status)).length ?? 0;
  return (
    <View style={{ gap: space.xl }}>
      <SectionHeader
        title={staff ? 'Private rescue triage' : 'Your private reports'}
        count={open}
        countLabel="open"
        tone={open ? 'attention' : 'neutral'}
      />
      <Notice>
        Exact locations and reporter contacts are private. Staff can triage and respond manually, or
        offer an assignment to an approved volunteer.
      </Notice>
      {!!staff && !!profiles.error && <ErrorState error={profiles.error} />}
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
                ?.map((p) => ({ label: p.full_name, value: p.id })) ?? []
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
      <CardHeader
        title={`Report ${r.id.slice(0, 8).toUpperCase()}`}
        meta={`Received ${new Date(r.created_at).toLocaleString()}`}
        badges={
          <>
            <Badge value={r.status} />
            <Badge value={r.urgency} />
          </>
        }
      />
      <Body style={{ fontSize: 14 }}>{r.description}</Body>
      <Body style={{ fontSize: 14 }}>Location: {r.location_details}</Body>
      <Button small variant="secondary" href={{pathname:'/rescues/[id]',params:{id:r.id}}}>Report details, photos, and conversation</Button>
      {!!staff && (
        <Body style={{ fontSize: 14 }}>
          Reporter: {r.reporter_name} · {r.reporter_contact}
        </Body>
      )}
      <View style={[styles.row, { gap: space.sm }]}>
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
                variant="success"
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
        <Button
          small
          variant="ghost"
          icon={expanded ? 'chevron-up' : 'chevron-down'}
          onPress={() => setExpanded(!expanded)}
        >
          {expanded ? 'Hide timeline' : 'View timeline'}
        </Button>
      </View>
      {!!staff && r.status === 'triaged' && volunteers.length > 0 && (
        <View
          style={{
            gap: space.md,
            paddingTop: space.lg,
            borderTopWidth: 1,
            borderTopColor: colors.line,
          }}
        >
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
        </View>
      )}
      {!!expanded && <Timeline type="rescue" id={r.id} />}
    </Card>
  );
}

function Assignments({ onAction }: { onAction: (a: Action) => void }) {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['assignments', user?.id], queryFn: () => api.assignments() });
  if (query.isLoading) return <SkeletonList />;
  if (query.error) return <ErrorState error={query.error} />;
  const assignments = query.data?.filter((a) => a.volunteer_id === user?.id);
  return (
    <View style={{ gap: space.xl }}>
      <SectionHeader
        title="Rescue assignments"
        count={assignments?.length ?? 0}
        countLabel="offered to you"
      />
      <Notice tone="attention">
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
      <CardHeader
        title={`Rescue assignment ${a.id.slice(0, 8)}`}
        badges={<Badge value={a.status} />}
      />
      <Button small variant="secondary" href={{pathname:'/assignments/[id]',params:{id:a.id}}}>Open assignment details</Button>
      <Body style={{ fontSize: 14 }}>{a.safety_instructions}</Body>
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
      <View style={[styles.row, { gap: space.sm }]}>
        {(a.status === 'offered'
          ? ['accept', 'decline']
          : a.status === 'accepted'
            ? ['progress', 'complete']
            : []
        ).map((action) => (
          <Button
            key={action}
            variant={
              action === 'decline'
                ? 'secondary'
                : action === 'complete'
                  ? 'success'
                  : action === 'progress'
                    ? 'secondary'
                    : 'primary'
            }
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
  if (query.isLoading) return <SkeletonList />;
  if (query.error) return <ErrorState error={query.error} />;
  const rows = query.data?.filter((n) => n.user_id === user?.id);
  const unread = rows?.filter((n) => !n.read_at).length ?? 0;
  return (
    <View style={{ gap: space.lg }}>
      <SectionHeader
        title="Your updates"
        count={unread}
        countLabel="unread"
        tone={unread ? 'info' : 'neutral'}
      />
      {!!error && <Notice tone="error">{error}</Notice>}
      {!rows?.length ? (
        <Empty
          title="A quiet moment"
          body="Application decisions, rescue updates, and access changes will appear here."
        />
      ) : (
        rows.map((n) => (
          <Card key={n.id} tone={n.read_at ? undefined : 'info'}>
            <CardHeader
              title={n.title}
              meta={new Date(n.created_at).toLocaleString()}
              badges={n.read_at ? undefined : <Badge value="new" />}
            />
            <Body style={{ fontSize: 14 }}>{n.body}</Body>
            {!n.read_at && (
              <View style={{ alignItems: 'flex-start' }}>
                <Button
                  small
                  variant="ghost"
                  icon="checkmark-outline"
                  onPress={() =>
                    void api
                      .command('mark_notification_read', { p_id: n.id })
                      .then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
                      .catch((e) => setError(errorMessage(e)))
                  }
                >
                  Mark as read
                </Button>
              </View>
            )}
          </Card>
        ))
      )}
    </View>
  );
}

function PeopleQueue({ onAction }: { onAction: (a: Action) => void }) {
  const {user,activeShelterId,demoDataEnabled}=useAuth();
  const profiles = useQuery({ queryKey: ['profiles'], queryFn: () => api.profiles() });
  const requests = useQuery({ queryKey: ['roleRequests',demoDataEnabled?'demo':'live',user?.id,activeShelterId], queryFn: () => api.roleRequests(activeShelterId??undefined) });
  const [role, setRole] = useState('staff');
  if (profiles.isLoading || requests.isLoading) return <SkeletonList />;
  if (profiles.error || requests.error)
    return <ErrorState error={profiles.error || requests.error} />;
  const pending = requests.data?.filter((r) => r.status === 'pending') ?? [];
  const people = profiles.data ?? [];
  const columns: Column<Profile>[] = [
    {
      key: 'name',
      header: 'Person',
      flex: 2,
      render: (p) => (
        <View style={{ gap: 2, minWidth: 0 }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>{p.full_name}</Text>
          <Text style={{ fontSize: 11, color: colors.muted }} numberOfLines={1}>
            Account: {p.id}
          </Text>
        </View>
      ),
    },
    {
      key: 'roles',
      header: 'Roles',
      flex: 2,
      render: (p) => (
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {p.memberships?.length ? (
            p.memberships.map((m) => <Badge key={m.role} value={m.role} />)
          ) : (
            <Badge value="adopter" />
          )}
        </View>
      ),
    },
    {
      key: 'action',
      header: 'Access',
      flex: 2,
      align: 'right',
      render: (p) => {
        const has = !!p.memberships?.some((m) => m.role === role);
        return (
          <Button
            variant={has ? 'danger' : 'secondary'}
            small
            onPress={() =>
              onAction({
                command: 'set_member_role',
                title: `${has ? 'Revoke' : 'Grant'} ${role} access for ${p.full_name}`,
                args: { p_user_id: p.id, p_role: role, p_grant: !has },
              })
            }
          >
            {has ? 'Revoke' : 'Grant'} {role} access
          </Button>
        );
      },
    },
  ];
  return (
    <View style={{ gap: space.xxl }}>
      <View style={{ gap: space.lg }}>
        <SectionHeader
          title="Volunteer requests"
          count={pending.length}
          countLabel="pending"
          tone={pending.length ? 'attention' : 'neutral'}
        />
        {pending.length ? (
          pending.map((r) => (
            <Card key={r.id} tone="attention">
              <CardHeader
                title={profiles.data?.find((p) => p.id === r.user_id)?.full_name || 'Adopter'}
                meta={`Requested ${new Date(r.created_at).toLocaleDateString()}`}
                badges={<Badge value={r.status} />}
              />
              <Body style={{ fontSize: 14 }}>{r.reason}</Body>
              {!!r.details && <>
                <Body>Availability: {r.details.availability}</Body>
                <Body>Experience: {r.details.experience}</Body>
                <Body>Contact: {r.details.contact}</Body>
                <Body>Consent: {r.details.consent ? 'Agreed' : 'Not provided'}</Body>
              </>}
              <View style={[styles.row, { gap: space.sm }]}>
                {[true, false].map((approve) => (
                  <Button
                    key={String(approve)}
                    small
                    variant={approve ? 'success' : 'danger'}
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
          <Empty
            title="No pending volunteer requests."
            body="Requests from adopters who would like to volunteer will appear here for your decision."
          />
        )}
      </View>

      <View style={{ gap: space.lg }}>
        <SectionHeader title="Shelter access" count={people.length} countLabel="people" />
        <Notice tone="attention">
          Grant privileged access only after verifying the person with your shelter. A user can have
          multiple roles. Revocations take effect on the next backend request.
        </Notice>
        <Choices
          label="Role to manage"
          value={role}
          onChange={setRole}
          options={['volunteer', 'staff', 'admin'].map((r) => ({ label: r, value: r }))}
        />
        <DataTable
          label="Shelter access by person"
          columns={columns}
          rows={people}
          keyExtractor={(p) => p.id}
        />
      </View>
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
  const columns: Column<Audit>[] = [
    { key: 'action', header: 'Action', flex: 2, render: (a) => <Badge value={a.action} /> },
    {
      key: 'entity',
      header: 'Entity',
      flex: 2,
      render: (a) => (
        <Text style={{ fontSize: 13, color: colors.ink }}>
          {a.entity_type} · {a.entity_id.slice(0, 8)}
        </Text>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      flex: 2,
      priority: 'low',
      render: (a) => (
        <Text style={{ fontSize: 12, color: colors.muted }} numberOfLines={1}>
          {a.actor_id ?? 'System / private report intake'}
        </Text>
      ),
    },
    {
      key: 'when',
      header: 'Recorded',
      flex: 2,
      align: 'right',
      render: (a) => (
        <Text style={{ fontSize: 12, color: colors.muted }}>
          {new Date(a.created_at).toLocaleString()}
        </Text>
      ),
    },
  ];
  return (
    <View style={{ gap: space.xxl }}>
      <View style={{ gap: space.lg }}>
        <SectionHeader
          title="Notification delivery"
          subtitle="In-app updates remain available even when email delivery is delayed. Delivery retries run separately from adoption decisions."
        />
        {health.error ? (
          <ErrorState error={health.error} />
        ) : (
          health.data?.map((h, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: space.lg, flexWrap: 'wrap' }}>
              <Stat label="Queued" value={h.pending} tone={h.pending ? 'attention' : 'neutral'} />
              <Stat label="Failed" value={h.failed} tone={h.failed ? 'danger' : 'neutral'} />
              <Stat label="Delivered" value={h.delivered} tone="success" />
            </View>
          ))
        )}
      </View>

      <View style={{ gap: space.lg }}>
        <SectionHeader
          title="Sensitive action audit"
          count={audit.data?.length ?? 0}
          countLabel="recorded"
        />
        {audit.isLoading ? (
          <SkeletonList rows={2} />
        ) : audit.error ? (
          <ErrorState error={audit.error} />
        ) : !audit.data?.length ? (
          <Empty
            title="No sensitive actions recorded yet."
            body="Approvals, rejections, role changes and other privileged actions are logged here."
          />
        ) : (
          <DataTable
            label="Sensitive action audit"
            columns={columns}
            rows={audit.data}
            keyExtractor={(a) => String(a.id)}
          />
        )}
      </View>
    </View>
  );
}

/** Compact figure tile for the delivery counts the panel already loads. */
function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'neutral' | 'attention' | 'danger' | 'success';
}) {
  const accent =
    tone === 'attention'
      ? colors.highlight
      : tone === 'danger'
        ? colors.danger
        : tone === 'success'
          ? colors.success
          : colors.lineStrong;
  return (
    <View
      style={{
        flexGrow: 1,
        flexBasis: 150,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.line,
        borderLeftWidth: 3,
        borderLeftColor: accent,
        borderRadius: radius.md,
        padding: space.lg,
        gap: 4,
      }}
    >
      <Text style={{ fontSize: 13, color: colors.muted }}>{label}</Text>
      <Text style={{ fontSize: 20, fontWeight: '700', color: colors.ink }}>{value}</Text>
    </View>
  );
}
