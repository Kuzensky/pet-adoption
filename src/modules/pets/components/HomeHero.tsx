import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Link } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { PetPhoto, type FeatherName } from '../../../components/NativeUI';
import { NativeText as Text } from '../../../components/NativeTypography';
import { PressScale } from '../../../components/motion';
import { Shimmer } from '../../../components/fx';
import { useTheme } from '../../../lib/appearance';
import { withAlpha } from '../../../lib/theme';
import type { Pet } from '../types';

const RADIUS = 32;
const capitalize = (value: string) => (value ? value[0].toUpperCase() + value.slice(1) : value);

function Stat({ icon, label, value, last }: { icon: FeatherName; label: string; value: string; last?: boolean }) {
  const { c } = useTheme();
  return <View accessible accessibilityLabel={`${label}: ${value}`}
    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4,
      borderRightWidth: last ? 0 : StyleSheet.hairlineWidth, borderRightColor: c.lineStrong }}>
    <Feather name={icon} size={19} color={c.ink2} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ color: c.ink3, fontSize: 12 }}>{label}</Text>
      <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700' }}>{value}</Text>
    </View>
  </View>;
}

/**
 * Home's featured pet, laid out like a device-ready card: the photo sits over
 * a large faded word, then a bold call to meet them and three quick facts.
 * `reason` explains a preference match; without one the pet is simply new.
 */
export function HomeHero({ pet, reason, loading }: { pet?: Pet; reason?: string; loading?: boolean }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  if (loading) return <Shimmer style={{ height: 414, borderRadius: RADIUS }} />;
  if (!pet) return null;
  const href = { pathname: '/pets/[id]' as const, params: { id: pet.id } };
  return <View style={{ borderRadius: RADIUS, backgroundColor: c.surface, boxShadow: c.raised, padding: 14, gap: 16 }}>
    {/* Stage: the watermark word with the photo resting over its lower half. */}
    <View style={{ height: 236 }}>
      <Text pointerEvents="none" accessible={false} numberOfLines={1} adjustsFontSizeToFit
        style={{ position: 'absolute', top: -4, left: 0, right: 0, textAlign: 'center', color: withAlpha(c.accent, 0.11),
          fontSize: Math.round(width * 0.25), lineHeight: Math.round(width * 0.27), fontWeight: '800', letterSpacing: 2 }}>
        ADOPT
      </Text>
      <Link href={href} asChild>
        <PressScale accessibilityRole="link" accessibilityLabel={`Meet ${pet.name}`} scaleTo={0.98}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: Math.round(width * 0.19) }}>
          <PetPhoto pet={pet} style={{ flex: 1, borderRadius: 24 }} />
          <View style={{ position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 6,
            paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: withAlpha(c.surface, 0.9) }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: reason ? c.accent : c.highlight }} />
            <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>{reason ? 'PICKED FOR YOU' : 'NEW TO MEET'}</Text>
          </View>
        </PressScale>
      </Link>
    </View>

    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text accessibilityRole="header" numberOfLines={1}
          style={{ fontSize: 24, lineHeight: 29, fontWeight: '800', letterSpacing: 0.2 }}>{`MEET ${pet.name.toUpperCase()}`}</Text>
        <Text numberOfLines={2} style={{ color: c.ink2, fontSize: 13, lineHeight: 18 }}>
          {reason ?? `${pet.breed} at ${pet.shelter_name ?? 'a PawLink shelter'}, ready for a home.`}
        </Text>
      </View>
      <Link href={href} asChild>
        <PressScale accessibilityRole="link" accessibilityLabel={`Say hello to ${pet.name}`} haptic="soft"
          style={{ minHeight: 50, paddingHorizontal: 22, borderRadius: 999, backgroundColor: c.inverse,
            alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: c.onInverse, fontSize: 15, fontWeight: '700' }}>Say hello</Text>
        </PressScale>
      </Link>
    </View>

    <View style={{ flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 6, borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.lineStrong }}>
      <Stat icon="calendar" label="Age" value={pet.age_label || capitalize(pet.age_group)} />
      <Stat icon="maximize-2" label="Size" value={capitalize(pet.size)} />
      <Stat icon="home" label="Shelter" value={pet.shelter_name ?? 'PawLink'} last />
    </View>
  </View>;
}
