import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Link } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { PetPhoto, type FeatherName } from '../../../components/NativeUI';
import { NativeText as Text } from '../../../components/NativeTypography';
import { PressScale } from '../../../components/motion';
import { Shimmer } from '../../../components/fx';
import { DogMascot } from '../../../components/DogMascot';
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
  const photo = pet.media[0]?.url;
  const card = { borderRadius: RADIUS, backgroundColor: c.surface, boxShadow: c.raised };
  return <View style={{ gap: 12 }}>
    <View style={[card, { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 20, gap: 14 }]}>
      {/* Stage: a large faded word with the pet resting in front, no frame. */}
      <View style={{ height: 210, alignItems: 'center', justifyContent: 'flex-end' }}>
        <Text pointerEvents="none" accessible={false} numberOfLines={1} adjustsFontSizeToFit
          style={{ position: 'absolute', top: 0, left: 0, right: 0, textAlign: 'center', color: withAlpha(c.ink, 0.05),
            fontSize: Math.round(width * 0.25), lineHeight: Math.round(width * 0.27), fontWeight: '800', letterSpacing: 2 }}>
          ADOPT
        </Text>
        <Link href={href} asChild>
          <PressScale accessibilityRole="link" accessibilityLabel={`Meet ${pet.name}`} scaleTo={0.98}
            style={{ width: '100%', height: 170, alignItems: 'center', justifyContent: 'flex-end' }}>
            {photo ? <PetPhoto pet={pet} style={{ width: '86%', height: '100%', borderRadius: 26 }} />
              : <DogMascot size={168} />}
          </PressScale>
        </Link>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text accessibilityRole="header" numberOfLines={1}
            style={{ fontSize: 24, lineHeight: 29, fontWeight: '800' }}>{`MEET ${pet.name.toUpperCase()}`}</Text>
          <Text numberOfLines={1} style={{ color: c.ink2, fontSize: 13 }}>{reason ?? `${pet.breed}, ready for a home.`}</Text>
        </View>
        <Link href={href} asChild>
          <PressScale accessibilityRole="link" accessibilityLabel={`Say hello to ${pet.name}`} haptic="soft"
            style={{ minHeight: 50, paddingHorizontal: 22, borderRadius: 999, backgroundColor: c.inverse,
              alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: c.onInverse, fontSize: 15, fontWeight: '700' }}>Say hello</Text>
          </PressScale>
        </Link>
      </View>
    </View>
    <View style={[card, { flexDirection: 'row', paddingVertical: 16, paddingHorizontal: 14 }]}>
      <Stat icon="calendar" label="Age" value={pet.age_label || capitalize(pet.age_group)} />
      <Stat icon="maximize-2" label="Size" value={capitalize(pet.size)} />
      <Stat icon="home" label="Shelter" value={pet.shelter_name ?? 'PawLink'} last />
    </View>
  </View>;
}
