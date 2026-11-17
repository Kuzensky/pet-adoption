import { View } from 'react-native';
import { useTheme } from '../../../lib/appearance';
import { NativeText as Text } from '../../../components/NativeTypography';
import { StatusPill, Surface } from '../../../components/NativeUI';
import { CapsuleBars, DotGauge, Shimmer, StatNumber } from '../../../components/fx';
import type { Pet } from '../types';

const species: { value: Pet['species']; label: string }[] = [
  { value: 'dog', label: 'Dogs' },
  { value: 'cat', label: 'Cats' },
  { value: 'other', label: 'Other' },
];

/**
 * Live snapshot of the listings already loaded on Home: how many are ready to
 * adopt now (the rest are on hold) and the mix of species. Nothing here is
 * estimated; when only the first page is loaded the caption says so.
 */
export function ShelterToday({ pets, total, loading }: { pets: Pet[]; total: number; loading: boolean }) {
  const { c } = useTheme();
  if (loading) return <Shimmer style={{ height: 196, borderRadius: 28 }} />;
  if (!pets.length) return null;
  const ready = pets.filter(pet => pet.availability === 'in_care').length;
  const counts = species.map(item => ({ ...item, count: pets.filter(pet => pet.species === item.value).length }));
  const most = Math.max(1, ...counts.map(item => item.count));
  const partial = total > pets.length;

  return <Surface style={{ gap: 14, padding: 18 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: '700' }}>Shelter today</Text>
      <StatusPill tone="softYellow" label={`${total} listed`} />
    </View>

    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <DotGauge value={ready / pets.length} size={150} dots={26} delay={150}
        accessibilityLabel={`${ready} of ${pets.length} pets are ready to adopt now`}>
        <StatNumber value={ready} size={28} glow delay={150} />
        <Text style={{ color: c.ink2, fontSize: 11, fontWeight: '600' }}>ready now</Text>
      </DotGauge>

      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-end' }}>
        {counts.map((item, index) => <View key={item.value} style={{ alignItems: 'center', gap: 6 }}>
          <StatNumber value={item.count} size={15} delay={260 + index * 90} accessibilityLabel={`${item.count}`} />
          <CapsuleBars values={[item.count / most]} height={66} width={26} delay={200 + index * 90}
            accessibilityLabel={`${item.label}: ${item.count}`} />
          <Text style={{ color: c.ink2, fontSize: 11, fontWeight: '600' }}>{item.label}</Text>
        </View>)}
      </View>
    </View>

    {partial && <Text style={{ color: c.ink2, fontSize: 12 }}>Based on the first {pets.length} listings.</Text>}
  </Surface>;
}
