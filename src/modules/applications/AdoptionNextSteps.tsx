import { View } from 'react-native';
import { Link, type Href } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { TextAction, type FeatherName } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { PressScale } from '../../components/motion';
import { useTheme } from '../../lib/appearance';
import { HomeSectionHeader } from '../pets/components/HomeSection';
import { useAdoptionTasks } from './useAdoptionJourney';
import { useActivity } from '../activity/useActivity';

const words = (value: string) => value.replaceAll('_', ' ');

/** One compact step: icon tile, pet name, one short line, arrow. */
export function StepRow({ icon, title, detail, href }: { icon: FeatherName; title: string; detail: string; href: Href }) {
  const { c } = useTheme();
  return <Link href={href} asChild>
    <PressScale accessibilityRole="link" accessibilityLabel={`${title}, ${detail}`} scaleTo={0.98}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 22,
        backgroundColor: c.surface, boxShadow: c.raised }}>
      <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={icon} size={19} color={c.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '700' }}>{title}</Text>
        <Text numberOfLines={1} style={{ color: c.ink2, fontSize: 12 }}>{detail}</Text>
      </View>
      <Feather name="arrow-up-right" size={17} color={c.ink} />
    </PressScale>
  </Link>;
}

export function AdoptionNextSteps({ staff = false }: { staff?: boolean }) {
  const tasks = useAdoptionTasks(staff);
  const { myApplications } = useActivity();
  const active = staff ? [] : myApplications
    .filter(a => ['submitted', 'under_review', 'interview', 'approved'].includes(a.status)).slice(0, 3);
  const appointments = tasks.data?.appointments ?? [], followUps = tasks.data?.follow_ups ?? [];
  if (tasks.error) return <TextAction label="Couldn’t load next steps · Retry" onPress={() => void tasks.refetch()} />;
  if (!appointments.length && !followUps.length && !active.length) return null;
  const journey = (id: string): Href => ({ pathname: '/applications/[id]', params: { id } });
  return <View style={{ gap: 10 }}>
    <HomeSectionHeader title={staff ? 'APPOINTMENTS' : 'NEXT STEPS'} />
    {appointments.slice(0, 4).map(a => <StepRow key={a.id} icon="calendar" title={`${a.pet_name} · ${words(a.kind)}`}
      detail={`${new Date(a.starts_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · ${words(a.status)}`}
      href={journey(a.application_id)} />)}
    {followUps.slice(0, 4).map(f => <StepRow key={f.id} icon="heart" title={`${f.pet_name} · Day ${f.day_number}`}
      detail={f.needs_help ? 'Support requested' : f.responded_at ? 'Sent' : `Due ${new Date(f.due_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}`}
      href={journey(f.application_id)} />)}
    {active.filter(a => !appointments.some(m => m.application_id === a.id)).map(a => <StepRow key={a.id} icon="file-text"
      title={a.pet_name ?? "Application"} detail={a.status === 'approved' ? 'Approved · prepare for handover' : words(a.status)} href={journey(a.id)} />)}
  </View>;
}
