import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { api, errorMessage } from '../pets/api';
import { Choices } from '../../components/ui';
import { NativeText as Text } from '../../components/NativeTypography';
import { TextAction } from '../../components/NativeUI';
export function ShelterPicker({ value, onChange, label = 'Choose a shelter' }: {
  value: string; onChange: (id: string) => void; label?: string;
}) {
  const { demoDataEnabled } = useAuth();
  const shelters = useQuery({ queryKey: ['shelters', demoDataEnabled ? 'demo' : 'live'], queryFn: () => api.shelters() });
  if (shelters.isPending) return <Text>Loading shelters…</Text>;
  if (shelters.error) return <View><Text accessibilityRole="alert">{errorMessage(shelters.error)}</Text><TextAction label="Retry shelters" onPress={() => void shelters.refetch()} /></View>;
  if (!shelters.data.length) return <Text>No receiving shelters are available yet.</Text>;
  return <Choices label={label} value={value} onChange={onChange}
    options={shelters.data.map(s => ({ value: s.id, label: s.name }))} />;
}
