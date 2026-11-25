import { StyleSheet, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { StatusPill, TextAction, type FeatherName, type Tone } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { PressScale } from '../../components/motion';
import { useTheme } from '../../lib/appearance';
import { HomeSectionHeader } from '../pets/components/HomeSection';
import { useAdoptionTasks } from './useAdoptionJourney';
import { useActivity } from '../activity/useActivity';

const words = (value: string) => { const text = value.replaceAll('_', ' '); return text[0].toUpperCase() + text.slice(1); };
const time = (value: string) => new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export type Step = { key: string; title: string; detail: string; href: Href; at?: string; icon?: FeatherName; tag?: string; tone?: Tone };

/** A calendar tile (day over month) for dated steps, or an icon for undated ones. */
function Leading({ at, icon }: { at?: string; icon?: FeatherName }) {
  const { c } = useTheme();
  const date = at ? new Date(at) : null;
  return <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
    {date ? <>
      <Text style={{ fontSize: 17, lineHeight: 19, fontWeight: '700' }}>{date.getDate()}</Text>
      <Text style={{ fontSize: 10, lineHeight: 12, color: c.ink3, fontWeight: '600' }}>
        {date.toLocaleDateString([], { month: 'short' }).toUpperCase()}
      </Text>
    </> : <Feather name={icon ?? 'file-text'} size={19} color={c.ink} />}
  </View>;
}

/** One row of the grouped list: date tile, pet and what is happening, a status tag, chevron. */
export function StepRow({ step, last }: { step: Step; last: boolean }) {
  const { c } = useTheme();
  return <Link href={step.href} asChild>
    <PressScale accessibilityRole="link" accessibilityLabel={`${step.title}, ${step.detail}${step.tag ? `, ${step.tag}` : ''}`} scaleTo={0.98}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12,
        borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderBottomColor: c.line }}>
      <Leading at={step.at} icon={step.icon} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '600' }}>{step.title}</Text>
        <Text numberOfLines={1} style={{ color: c.ink3, fontSize: 13 }}>{step.detail}</Text>
      </View>
      {!!step.tag && <StatusPill label={step.tag} tone={step.tone ?? 'sunken'} />}
      <Feather name="chevron-right" size={18} color={c.ink3} />
    </PressScale>
  </Link>;
}

/** Rows on one white card, separated by hairlines. */
export function StepGroup({ steps }: { steps: Step[] }) {
  const { c } = useTheme();
  return <View style={{ borderRadius: 24, backgroundColor: c.surface, boxShadow: c.raised, paddingHorizontal: 14 }}>
    {steps.map((step, index) => <StepRow key={step.key} step={step} last={index === steps.length - 1} />)}
  </View>;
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

  // Dated steps first, soonest at the top; open applications without a date follow.
  const dated: Step[] = [
    ...appointments.slice(0, 4).map(a => ({ key: a.id, title: a.pet_name, detail: `${words(a.kind)} · ${time(a.starts_at)}`,
      href: journey(a.application_id), at: a.starts_at, tag: words(a.status),
      tone: (a.status === 'confirmed' ? 'softBlue' : 'softYellow') as Tone })),
    ...followUps.slice(0, 4).map(f => ({ key: f.id, title: f.pet_name, detail: `Day ${f.day_number} check-in`,
      href: journey(f.application_id), at: f.due_at,
      tag: f.needs_help ? 'Help asked' : f.responded_at ? 'Sent' : 'Due',
      tone: (f.needs_help ? 'softRed' : f.responded_at ? 'sunken' : 'softBlue') as Tone })),
  ].sort((a, b) => Date.parse(a.at!) - Date.parse(b.at!));
  const undated: Step[] = active.filter(a => !appointments.some(m => m.application_id === a.id)).map(a => ({
    key: a.id, title: a.pet_name ?? 'Application', detail: 'Application', href: journey(a.id), icon: 'file-text',
    tag: a.status === 'approved' ? 'Approved' : words(a.status), tone: a.status === 'approved' ? 'softBlue' : 'sunken' }));
  const steps = [...dated, ...undated];

  return <View style={{ gap: 12 }}>
    <HomeSectionHeader title={staff ? 'Appointments' : 'Next steps'} />
    <StepGroup steps={steps} />
  </View>;
}
