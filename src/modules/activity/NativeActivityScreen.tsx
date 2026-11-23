import { useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Link, type Href } from 'expo-router';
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

/** A tracked item (application or report) that opens its dashboard view. */
function PipelineCard({ title, detail, status, tone, steps, current, danger, href, index }: {
  title: string; detail: string; status: string; tone: Tone; steps: string[]; current: number; danger: boolean;
  href: Href; index: number;
}) {
  const { c } = useTheme();
  const label = statusLabel(status);
  return <Animated.View entering={rise(index, { delay: 120 })} layout={reflow}>
    <Link href={href} asChild>
      <PressScale accessibilityRole="link" accessibilityLabel={`${title}, ${progressLabel(label, current, steps.length)}`}
        scaleTo={0.98}
        // Flattened: a Link with asChild only forwards a single style object to its child.
        style={StyleSheet.flatten([{ padding: 16, paddingBottom: 18, gap: 16, borderRadius: 28, backgroundColor: c.surface }, chrome(c)])}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700' }}>{title}</Text>
            <Text numberOfLines={1} style={{ color: c.ink2, fontSize: 13 }}>{detail}</Text>
          </View>
          <StatusPill label={label} tone={tone} />
        </View>
        <StepTrack steps={steps} current={current} tone={danger ? 'danger' : 'accent'}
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
  return <PipelineCard index={index} title={item.pet_name || 'Application'} detail={new Date(item.created_at).toLocaleDateString()}
    status={item.status} tone={ended ? 'danger' : done ? 'accent' : 'accentSoft'} steps={applicationSteps} current={current}
    danger={ended} href={{ pathname: '/applications/[id]', params: { id:item.id } }} />;
}

function ReportCard({ item, index }: { item: Rescue; index: number }) {
  const current = reportStep[item.status] ?? 0;
  const steps = reportSteps(item.status);
  return <PipelineCard index={index} title="Animal report" detail={new Date(item.created_at).toLocaleDateString()}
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

function UpdateCard({ item, index, onRead }: { item: Notification; index: number; onRead: (id: string) => void }) {
  const { c } = useTheme();
  const unread = !item.read_at;
  return <Animated.View entering={rise(index, { delay: 160 })} layout={reflow}
    style={[{ padding: 18, gap: 6, borderRadius: 28, backgroundColor: unread ? c.surface : c.surface2 }, unread ? chrome(c) : null]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {unread && <UnreadDot />}
      <Text style={{ flex: 1, fontWeight: '700', fontSize: 15 }}>{item.title}</Text>
    </View>
    <Text style={{ color: c.ink2, fontSize: 14, lineHeight: 20 }}>{item.body}</Text>
    {item.target_type==='conversation'&&item.target_id&&<TextAction label="Open conversation"
      href={{pathname:'/messages/[id]',params:{id:item.target_id}}}/>}
    {item.target_type==='application'&&item.target_id&&<TextAction label={item.reminder_appointment_id ? 'View appointment' : 'Open adoption journey'}
      href={{pathname:'/applications/[id]',params:{id:item.target_id, ...(item.reminder_appointment_id && { appointment: item.reminder_appointment_id })}}}/>}
    {item.target_type==='rescue'&&item.target_id&&<TextAction label="Open rescue report"
      href={{pathname:'/rescues/[id]',params:{id:item.target_id}}}/>}
    {item.target_type==='assignment'&&item.target_id&&<TextAction label="Open rescue assignment"
      href={{pathname:'/assignments/[id]',params:{id:item.target_id}}}/>}
    {item.target_type==='volunteer_request'&&item.target_id&&<TextAction label="Open volunteer request"
      href={{pathname:'/volunteer-requests/[id]',params:{id:item.target_id}}}/>}
    {unread && <Animated.View exiting={FadeOut.duration(180)}>
      <TextAction label="Mark as read" onPress={() => onRead(item.id)} />
    </Animated.View>}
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
  const read = myNotifications.length - unread.length;
  const markRead = (id: string) => void api.command('mark_notification_read', { p_id: id })
    .then(() => cache.invalidateQueries({ queryKey: ['notifications'] }))
    .then(() => showToast({ title: 'Marked as read', tone: 'success' }))
    .catch(e => { setError(errorMessage(e)); showToast({ title: 'Couldn’t update', message: errorMessage(e), tone: 'error' }); });
  const stats = [
    { value: myApplications.length, label: 'Applications' },
    { value: myReports.length, label: 'Reports' },
    { value: unread.length, label: 'Unread' },
  ];
  const total = myNotifications.length;

  return <NativePage safeTop>
    <Animated.View entering={rise(0)}><NativeTitle title="My Journey" /></Animated.View>
    {!!user&&<TextAction label="Refresh journey" onPress={()=>{for(const key of ['applications','rescues','notifications','volunteer-work','adoption-tasks'])void cache.invalidateQueries({queryKey:[key]});}} />}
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
      <Animated.View entering={rise(1)}>
        <Surface style={{ gap: 18, overflow: 'hidden', paddingVertical: 20 }}>
          <Text style={{ color: c.ink2, fontSize: 13, fontWeight: '600' }}>Overview</Text>
          <View style={{ flexDirection: 'row' }}>
            {stats.map((stat, i) => <View key={stat.label} accessible accessibilityLabel={`${stat.value} ${stat.label}`}
              style={{ flex: 1, gap: 2, paddingLeft: i ? 14 : 0, borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.line }}>
              <StatNumber value={stat.value} size={26} glow={stat.label === 'Unread' && stat.value > 0} delay={120 + i * 90} />
              <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '600' }}>{stat.label}</Text>
            </View>)}
          </View>
          {total > 0 && <View style={{ gap: 8 }}>
            <View accessible accessibilityLabel={`${read} of ${total} updates read`}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '600' }}>Updates read</Text>
              <StatNumber value={read} suffix={`/${total}`} size={14} delay={300} />
            </View>
            <SegmentedBar value={read / total} segments={total <= 12 ? total : 24} height={16} delay={300}
              accessibilityLabel={`${read} of ${total} updates read`} />
          </View>}
        </Surface>
      </Animated.View>
      {!!error && <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: 13 }}>{error}</Text>}

      <View style={{ gap: 10 }}>
        <NativeSectionTitle title="Applications" />
        {myApplications.length ? myApplications.map((item, i) => <ApplicationCard key={item.id} item={item} index={i} />) :
          <NativeEmpty title="No applications yet" icon="file-text"><TextAction label="Browse pets" href="/pets" /></NativeEmpty>}
      </View>

      <View style={{ gap: 10 }}>
        <NativeSectionTitle title="Reports" />
        {myReports.length ? myReports.map((item, i) => <ReportCard key={item.id} item={item} index={i} />) :
          <NativeEmpty title="No reports yet" icon="alert-triangle"><TextAction label="Report an animal" href="/report" /></NativeEmpty>}
      </View>

      <View style={{ gap: 10 }}>
        <NativeSectionTitle title="Updates" />
        {myNotifications.length ? myNotifications.map((item, i) => <UpdateCard key={item.id} item={item} index={i}
          onRead={markRead} />) : <NativeEmpty title="All caught up" icon="check-circle" />}
      </View>

      {user.roles.some(role => role !== 'adopter') && <Tile tone="sunken" title="Shelter workspace" href="/dashboard" />}
    </>}
  </NativePage>;
}
