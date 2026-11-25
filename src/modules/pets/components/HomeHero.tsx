import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Link } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Feather from '@expo/vector-icons/Feather';
import { PetPhoto, type FeatherName } from '../../../components/NativeUI';
import { NativeText as Text } from '../../../components/NativeTypography';
import { PressScale } from '../../../components/motion';
import { Shimmer } from '../../../components/fx';
import { PawLinkMark } from '../../../components/PawLinkMark';
import { useTheme } from '../../../lib/appearance';
import { withAlpha } from '../../../lib/theme';
import type { Pet } from '../types';

const RADIUS = 32;
/** Archie with the background removed, so the whole dog sits on the card. */
const CUTOUT = require('../../../../assets/demo/archie-cutout.png');
const capitalize = (value: string) => (value ? value[0].toUpperCase() + value.slice(1) : value);

function Stat({ icon, label, value, last }: { icon: FeatherName; label: string; value: string; last?: boolean }) {
  const { c } = useTheme();
  return <View accessible accessibilityLabel={`${label}: ${value}`}
    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4,
      borderRightWidth: last ? 0 : StyleSheet.hairlineWidth, borderRightColor: c.lineStrong }}>
    <Feather name={icon} size={20} color={c.ink} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ color: c.ink3, fontSize: 12, lineHeight: 16 }}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontSize: 14, lineHeight: 19, fontWeight: '600' }}>{value}</Text>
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
  // With no pet to feature yet, the same card points to the shelters instead.
  const href = pet ? { pathname: '/pets/[id]' as const, params: { id: pet.id } } : '/shelters' as const;
  const photo = pet?.media[0]?.url;
  const cutout = pet?.name.toLowerCase() === 'archie';
  const name = pet ? pet.name : 'your match';
  // Two layers, as in the reference: a tinted outer container, a raised white
  // card inside its top, and the facts row in the container's own lower band.
  return <View style={{ borderRadius: RADIUS + 6, backgroundColor: c.surface, boxShadow: '0px 6px 20px rgba(17,24,39,0.05)', }}>
    <View style={{ borderRadius: RADIUS, backgroundColor: c.surface, boxShadow: '0px 10px 24px rgba(17,24,39,0.08), 0px 1px 2px rgba(17,24,39,0.04)' }}>
      <View style={{ borderRadius: RADIUS, overflow: 'hidden', paddingHorizontal: 20, paddingBottom: 20, gap: 14 }}>
        {/* Stage: a faint oversized word cropped by the card's top edge, the pet resting over it. */}
        <View style={{ height: cutout ? 250 : 210, alignItems: 'center', justifyContent: 'flex-end' }}>
          <Text pointerEvents="none" accessible={false} numberOfLines={1} ellipsizeMode="clip"
            style={{ position: 'absolute', top: -Math.round(width * 0.075), left: -10, right: -10, textAlign: 'center',
              color: withAlpha(c.ink, 0.045), fontSize: Math.round(width * 0.27), lineHeight: Math.round(width * 0.29),
              fontWeight: '800', letterSpacing: 1 }}>
            ADOPT
          </Text>
          {/* Fade the word out toward the top edge. */}
          <LinearGradient pointerEvents="none" colors={[c.surface, withAlpha(c.surface, 0)]}
            style={{ position: 'absolute', top: 0, left: -20, right: -20, height: Math.round(width * 0.2) }} />
          <Link href={href} asChild>
            <PressScale accessibilityRole="link" accessibilityLabel={`MEET ${name.toUpperCase()}`} scaleTo={0.98}
              style={{ width: '100%', height: cutout ? 236 : 176, alignItems: 'center', justifyContent: 'flex-end' }}>
              {cutout ? <View style={{ width: '100%', height: '100%' }}>
                <Image source={CUTOUT} accessibilityLabel={`${name}, a young husky`} resizeMode="contain"
                  style={{ width: '100%', height: '100%' }} />
                {/* Soften the photo's straight bottom edge into the card. */}
                <LinearGradient pointerEvents="none" colors={[withAlpha(c.surface, 0), c.surface]}
                  style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 50 }} />
              </View>
                : photo && pet ? <PetPhoto pet={pet} style={{ width: '82%', height: '100%', borderRadius: 26 }} />
                : <PawLinkMark size={170} />}
            </PressScale>
          </Link>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
              style={{ fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 }}>{`Meet ${name}`}</Text>
            <Text numberOfLines={1} style={{ color: c.ink3, fontSize: 14, lineHeight: 19 }}>{pet ? reason ?? `${pet.breed}, ready for a home.` : 'New pets from shelters appear here.'}</Text>
          </View>
          <Link href={href} asChild>
            <PressScale accessibilityRole="link" accessibilityLabel={pet ? `Say hello to ${name}` : 'See shelters'} haptic="soft"
              style={{ minHeight: 50, paddingHorizontal: 22, borderRadius: 16, backgroundColor: c.inverse,
                alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: c.onInverse, fontSize: 15, fontWeight: '700' }}>{pet ? 'Say hello' : 'Shelters'}</Text>
            </PressScale>
          </Link>
        </View>
      </View>
    </View>
    <View style={{ flexDirection: 'row', paddingVertical: 20, paddingHorizontal: 8 }}>
      <Stat icon="calendar" label="Age" value={pet ? pet.age_label || capitalize(pet.age_group) : '—'} />
      <Stat icon="maximize-2" label="Size" value={pet ? capitalize(pet.size) : '—'} />
      <Stat icon="home" label="Shelter" value={pet?.shelter_name ?? 'PawLink'} last />
    </View>
  </View>;
}
