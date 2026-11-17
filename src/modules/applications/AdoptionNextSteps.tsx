import { View } from 'react-native';
import { Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { useTheme } from '../../lib/appearance';
import { useAdoptionTasks } from './useAdoptionJourney';
import { useActivity } from '../activity/useActivity';

export function AdoptionNextSteps({ staff = false }: { staff?: boolean }) {
  const tasks = useAdoptionTasks(staff);
  const { c } = useTheme();
  const { myApplications } = useActivity();
  const active = staff
    ? []
    : myApplications
        .filter((a) => ['submitted', 'under_review', 'interview', 'approved'].includes(a.status))
        .slice(0, 3);
  const appointments = tasks.data?.appointments ?? [],
    followUps = tasks.data?.follow_ups ?? [];
  if (tasks.error)
    return (
      <Surface style={{ gap: 8 }}>
        <Text>Couldn’t load upcoming adoption tasks.</Text>
        <TextAction label="Try again" onPress={() => void tasks.refetch()} />
      </Surface>
    );
  if (!appointments.length && !followUps.length && !active.length) return null;
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={{ fontSize: 19, fontWeight: '700' }}>
        {staff ? 'Appointments and aftercare' : 'Your next steps'}
      </Text>
      {appointments.slice(0, 4).map((a) => (
        <Surface key={a.id} style={{ gap: 8 }}>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>
            {a.pet_name} · {a.kind.replaceAll('_', ' ')}
          </Text>
          <Text style={{ color: c.ink2 }}>
            {new Date(a.starts_at).toLocaleString()} · {a.status.replaceAll('_', ' ')}
          </Text>
          <Text style={{ color: c.ink2 }}>{a.shelter_name}</Text>
          <TextAction
            label="Review appointment"
            href={{ pathname: '/applications/[id]', params: { id: a.application_id } }}
          />
        </Surface>
      ))}
      {followUps.slice(0, 4).map((f) => (
        <Surface key={f.id} style={{ gap: 8 }}>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>
            {f.pet_name} · Day {f.day_number} check-in
          </Text>
          <Text style={{ color: c.ink2 }}>
            {f.needs_help
              ? 'Support requested'
              : f.responded_at
                ? 'Awaiting shelter review'
                : `Due ${new Date(f.due_at).toLocaleDateString()}`}
          </Text>
          <TextAction
            label={staff ? 'Review aftercare' : 'Open check-in'}
            href={{ pathname: '/applications/[id]', params: { id: f.application_id } }}
          />
        </Surface>
      ))}
      {active
        .filter((a) => !appointments.some((m) => m.application_id === a.id))
        .map((a) => (
          <Surface key={a.id} style={{ gap: 8 }}>
            <Text style={{ fontSize: 16, fontWeight: '700' }}>
              {a.pet_name} · {a.status.replaceAll('_', ' ')}
            </Text>
            <Text style={{ color: c.ink2 }}>
              {a.status === 'approved'
                ? 'Review care information and prepare for handover.'
                : 'Open your journey for the latest shelter decision and next steps.'}
            </Text>
            <TextAction
              label="Open adoption journey"
              href={{ pathname: '/applications/[id]', params: { id: a.id } }}
            />
          </Surface>
        ))}
    </View>
  );
}
