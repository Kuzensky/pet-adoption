import { useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Link, useRouter, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Feather from '@expo/vector-icons/Feather';
import Animated, { FadeOut, useAnimatedStyle } from 'react-native-reanimated';
import { useActivity } from './useActivity';
import { api, errorMessage } from '../pets/api';
import type { Application, ApplicationStatus, History, Notification, Rescue } from '../pets/types';
import { NativeEmpty, NativePage, NativeSectionTitle, NativeTitle, PillButton, StatusPill, Surface, TextAction, Tile,
  type Tone } from '../../components/NativeUI';
import { NativeText as Text, typeScale } from '../../components/NativeTypography';
import { PressScale, reflow, rise, usePulse } from '../../components/motion';
import { SegmentedBar, Shimmer, StatNumber, StepTrack } from '../../components/fx';
import { useToast } from '../../components/ToastProvider';
import { useTheme } from '../../lib/appearance';
import type { Palette } from '../../lib/theme';
import { ApplicationDraftList } from '../applications/ApplicationDraftList';
import { AdoptionNextSteps } from '../applications/AdoptionNextSteps';
import { VolunteerJourneyList } from '../volunteers/VolunteerJourneyList';
import { HomeSectionHeader } from '../pets/components/HomeSection';

/** Card edge: a hairline on dark canvases, a soft drop on light ones. */
const chrome = (c: Palette): ViewStyle => c.mode === 'dark'
  ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }
  : { boxShadow: c.raised };

const statusLabel = (status: string) => {
  const text = status.replaceAll('_', ' ');
  return text[0].toUpperCase() + text.slice(1);
};

// ─── Application pipeline ────────────────────────────────────────────────
const applicationSteps = ['Sent', 'Review', 'Interview', 'Approved', 'Home'];
const applicationStep: Partial<Record<ApplicationStatus, number>> = {
  submitted: 0,
  under_review: 1,
  interview: 2,
  approved: 3,
  placement_completed: applicationSteps.length,
};
const endedStatuses: ApplicationStatus[] = ['rejected', 'withdrawn', 'placement_failed'];

/**
 * Where an ended application stopped. The status history says which state it
 * left; without it, the interview date is the best evidence of how far it got.
 */
function stepReached(app: Application, history?: History[]) {
  let previous: string | null | undefined;
  for (const entry of history ?? []) if (entry.new_state === app.status) previous = entry.previous_state;
  const fromHistory = previous ? applicationStep[previous as ApplicationStatus] : undefined;
  if (fromHistory !== undefined) return Math.min(fromHistory, applicationSteps.length - 1);
  if (app.status === 'placement_failed') return applicationSteps.length - 1;
  if (app.interview_at) return 2;
  return app.status === 'rejected' ? 1 : 0;
}

// ─── Report pipeline ─────────────────────────────────────────────────────
const reportStep: Record<string, number> = { submitted: 0, triaged: 1, assigned: 2, in_progress: 3, resolved: 5, closed: 5 };
const reportSteps = (status: string) => ['Sent', 'Triaged', 'Assigned', 'Helping', status === 'closed' ? 'Closed' : 'Resolved'];

const progressLabel = (label: string, current: number, total: number) =>
  current >= total ? `${label}, complete` : `${label}, step ${current + 1} of ${total}`;

/** A tracked item (application or report): one compact row with a thin progress bar. */
function PipelineCard({ title, detail, status, steps, current, danger, href, index, icon }: {
  title: string; detail: string; status: string; tone?: Tone; steps: string[]; current: number; danger: boolean;
  href: Href; index: number; icon: React.ComponentProps<typeof Feather>['name'];
}) {
  const { c } = useTheme();
  const label = statusLabel(status);
  return <Animated.View entering={rise(index, { delay: 80 })} layout={reflow}>
    <Link href={href} asChild>
      <PressScale accessibilityRole="link" accessibilityLabel={`${title}, ${progressLabel(label, current, steps.length)}`}
        scaleTo={0.98}
        // Flattened: a Link with asChild only forwards a single style object to its child.
        style={StyleSheet.flatten([{ padding: 12, gap: 10, borderRadius: 22, backgroundColor: c.surface }, chrome(c)])}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name={icon} size={18} color={danger ? c.danger : c.ink} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700' }}>{title}</Text>
            <Text numberOfLines={1} style={{ color: danger ? c.danger : c.ink2, fontSize: 12 }}>{label} · {detail}</Text>
          </View>
          <Feather name="arrow-up-right" size={17} color={c.ink} />
        </View>
        <SegmentedBar value={Math.min(current, steps.length) / steps.length} segments={steps.length} height={5}
          accessibilityLabel={progressLabel(label, current, steps.length)} />
      </PressScale>
    </Link>
  </Animated.View>;
}

function ApplicationCard({ item, index }: { item: Application; index: number }) {
  const ended = endedStatuses.includes(item.status);
  // Only ended applications need their history, to show where they stopped.
  const history = useQuery({
    queryKey: ['history', 'application', item.id],
    queryFn: () => api.history('application', item.id),
    enabled: ended,
  });
  const current = ended ? stepReached(item, history.data) : applicationStep[item.status] ?? 0;
  const done = item.status === 'placement_completed';
  return <PipelineCard index={index} icon="file-text" title={item.pet_name || 'Application'} detail={new Date(item.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
    status={item.status} tone={ended ? 'danger' : done ? 'accent' : 'accentSoft'} steps={applicationSteps} current={current}
    danger={ended} href={{ pathname: '/applications/[id]', params: { id:item.id } }} />;
}

function ReportCard({ item, index }: { item: Rescue; index: number }) {
  const current = reportStep[item.status] ?? 0;
  const steps = reportSteps(item.status);
  return <PipelineCard index={index} icon="alert-triangle" title="Animal report" detail={new Date(item.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
    status={item.status} tone={current >= steps.length ? 'accent' : 'accentSoft'} steps={steps} current={current} danger={false}
    href={{ pathname: '/rescues/[id]', params: { id: item.id } }} />;
}

/** Accent dot with a breathing halo; marks an unread update. */
function UnreadDot() {
  const { c } = useTheme();
  const pulse = usePulse(true, 1500);
  const halo = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 1.4 }] }));
  return <View accessible accessibilityLabel="Unread" style={{ width: 14, height: 14, alignItems: 'center', justifyContent: 'center' }}>
    <Animated.View style={[{ position: 'absolute', width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent }, halo]} />
    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent, boxShadow: `0px 0px 10px ${c.glow}` }} />
  </View>;
}

function targetOf(item: Notification): Href | undefined {
  const id = item.target_id;
  if (!id) return undefined;
  switch (item.target_type) {
    case 'conversation': return { pathname: '/messages/[id]', params: { id } };
    case 'application': return { pathname: '/applications/[id]',
      params: { id, ...(item.reminder_appointment_id && { appointment: item.reminder_appointment_id }) } };
    case 'rescue': return { pathname: '/rescues/[id]', params: { id } };
    case 'assignment': return { pathname: '/assignments/[id]', params: { id } };
    case 'volunteer_request': return { pathname: '/volunteer-requests/[id]', params: { id } };
    default: return undefined;
  }
}

/** One update as a compact row; tapping opens its record and marks it read. */
function UpdateCard({ item, index, onRead }: { item: Notification; index: number; onRead: (id: string) => void }) {
  const { c } = useTheme();
  const router = useRouter();
  const unread = !item.read_at;
  const href = targetOf(item);
  return <Animated.View entering={rise(index, { delay: 100 })} layout={reflow}>
    <PressScale accessibilityRole={href ? 'link' : 'button'} accessibilityLabel={`${unread ? 'Unread, ' : ''}${item.title}`}
      scaleTo={0.98} onPress={() => { if (unread) onRead(item.id); if (href) router.push(href); }}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 20,
        backgroundColor: unread ? c.surface : c.surface2 }, unread ? chrome(c) : null]}>
      {unread ? <UnreadDot /> : <View style={{ width: 14 }} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontWeight: '700', fontSize: 14 }}>{item.title}</Text>
        <Text numberOfLines={1} style={{ color: c.ink2, fontSize: 12 }}>{item.body}</Text>
      </View>
      {!!href && <Feather name="chevron-right" size={17} color={c.ink3} />}
    </PressScale>
  </Animated.View>;
}

/** Placeholder blocks in the shape of the loaded screen. */
function LoadingBlocks() {
  return <View style={{ gap: 12 }}>
    <Shimmer style={{ height: 168, borderRadius: 28 }} />
    {[0, 1, 2].map(i => <Shimmer key={i} style={{ height: 112, borderRadius: 28 }} />)}
  </View>;
}

export default function NativeActivityScreen() {
  const { c } = useTheme();
  const activity = useActivity();
  const cache = useQueryClient();
  const [error, setError] = useState('');
  const { showToast } = useToast();
  const { user, applications, rescues, notifications, myApplications, myReports, myNotifications } = activity;
  const loading = applications.isLoading || rescues.isLoading || notifications.isLoading;
  const failure = applications.error || rescues.error || notifications.error;
  const unread = myNotifications.filter(item => !item.read_at);
  const markRead = (id: string) => void api.command('mark_notification_read', { p_id: id })
    .then(() => cache.invalidateQueries({ queryKey: ['notifications'] }))
    .then(() => showToast({ title: 'Marked as read', tone: 'success' }))
    .catch(e => { setError(errorMessage(e)); showToast({ title: 'Couldn’t update', message: errorMessage(e), tone: 'error' }); });
  const stats = [
    { value: myApplications.length, label: 'Applications' },
    { value: myReports.length, label: 'Reports' },
    { value: unread.length, label: 'Unread' },
  ];

  return <NativePage safeTop>
    <Animated.View entering={rise(0)}><NativeTitle title="Journey" /></Animated.View>
    {!!user&&<ApplicationDraftList/>}
    {!!user&&<AdoptionNextSteps/>}
    {!!user&&<VolunteerJourneyList/>}
    {!user ? <Animated.View entering={rise(1)}>
      <Surface style={{ alignItems: 'center', paddingVertical: 36, gap: 12, overflow: 'hidden' }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.accentSoft, alignItems: 'center',
          justifyContent: 'center' }}>
          <Feather name="activity" size={26} color={c.accentText} />
        </View>
        <Text accessibilityRole="header" style={[typeScale.headline, { textAlign: 'center' }]}>
          Sign in to see your activity
        </Text>
        <View style={{ alignSelf: 'stretch', marginTop: 4 }}>
          <PillButton tone="primary" label="Sign in" href={{ pathname: '/auth', params: { next: '/activity' } }} />
        </View>
      </Surface>
    </Animated.View> : failure ? <NativeEmpty title="Couldn’t load activity" body={errorMessage(failure)}>
      <TextAction label="Try again" onPress={() => {
        void applications.refetch(); void rescues.refetch(); void notifications.refetch();
      }} />
    </NativeEmpty> : loading ? <LoadingBlocks /> : <>
      <Animated.View entering={rise(1)} style={[{ flexDirection: 'row', paddingVertical: 14, borderRadius: 22,
        backgroundColor: c.surface }, chrome(c)]}>
        {stats.map((stat, i) => <View key={stat.label} accessible accessibilityLabel={`${stat.value} ${stat.label}`}
          style={{ flex: 1, alignItems: 'center', borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.lineStrong }}>
          <StatNumber value={stat.value} size={22} delay={100 + i * 80} />
          <Text style={{ color: c.ink2, fontSize: 12 }}>{stat.label}</Text>
        </View>)}
      </Animated.View>
      {!!error && <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: 13 }}>{error}</Text>}

      <View style={{ gap: 8 }}>
        <HomeSectionHeader title="APPLICATIONS" />
        {myApplications.length ? myApplications.map((item, i) => <ApplicationCard key={item.id} item={item} index={i} />) :
          <TextAction label="No applications yet · Browse pets" href="/pets" />}
      </View>

      <View style={{ gap: 8 }}>
        <HomeSectionHeader title="REPORTS" />
        {myReports.length ? myReports.map((item, i) => <ReportCard key={item.id} item={item} index={i} />) :
          <TextAction label="No reports · Report an animal" href="/report" />}
      </View>

      <View style={{ gap: 8 }}>
        <HomeSectionHeader title="UPDATES" />
        {myNotifications.length ? myNotifications.map((item, i) => <UpdateCard key={item.id} item={item} index={i}
          onRead={markRead} />) : <Text style={{ color: c.ink2, fontSize: 13 }}>All caught up.</Text>}
      </View>

      {user.roles.some(role => role !== 'adopter') && <Tile tone="sunken" title="Shelter workspace" href="/dashboard" />}
    </>}
  </NativePage>;
}
