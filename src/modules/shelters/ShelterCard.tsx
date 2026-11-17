import { View } from 'react-native';
import { Link } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import type { Shelter } from '../pets/types';
import { StatusPill } from '../../components/NativeUI';
import { NativeText as Text, typeScale } from '../../components/NativeTypography';
import { PressScale } from '../../components/motion';
import { useTheme } from '../../lib/appearance';

/** A shelter at a glance: name, city and how many animals it is caring for. Opens its page. */
export function ShelterCard({ shelter, width }: { shelter: Shelter; width?: number }) {
  const { c } = useTheme();
  const label = `${shelter.name}${shelter.city ? `, ${shelter.city}` : ''}, ${shelter.in_care} in care`;
  return <Link href={{ pathname: '/shelters/[id]', params: { id: shelter.id } }} asChild>
    <PressScale accessibilityRole="link" accessibilityLabel={label} haptic="soft" scaleTo={0.97}
      style={{ width, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24,
        backgroundColor: c.surface, boxShadow: c.raised }}>
      <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c.highlightSoft,
        alignItems: 'center', justifyContent: 'center' }}>
        <Feather name="home" size={20} color={c.onHighlight} />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ gap: 2 }}>
          <Text numberOfLines={1} style={typeScale.headline}>{shelter.name}</Text>
          {!!shelter.city && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Feather name="map-pin" size={12} color={c.ink3} />
            <Text numberOfLines={1} style={[typeScale.subhead, { color: c.ink2 }]}>{shelter.city}</Text>
          </View>}
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <StatusPill tone="accentSoft" label={`${shelter.in_care} in care`} />
          {shelter.on_hold > 0 && <StatusPill tone="softYellow" label={`${shelter.on_hold} on hold`} />}
        </View>
      </View>
      <Feather name="chevron-right" size={18} color={c.ink3} />
    </PressScale>
  </Link>;
}
