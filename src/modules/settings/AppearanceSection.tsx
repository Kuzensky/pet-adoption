import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '../../lib/appearance';
import { accentOrder, accents, radius, readableInk, withAlpha, type AccentId, type ModePreference } from '../../lib/theme';
import { NativeText as Text } from '../../components/NativeTypography';
import { PressScale, springs } from '../../components/motion';
import { SegmentedBar } from '../../components/fx';
import { SegmentedControl } from './SegmentedControl';

const modes: { value: ModePreference; label: string; icon: 'smartphone' | 'sun' | 'moon' }[] = [
  { value: 'system', label: 'System', icon: 'smartphone' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
];

const CARD_PAD = 16;

/** Light/dark mode, the accent swatches and a live preview of both. */
export function AppearanceSection() {
  const { c, mode, preference, accent, setPreference, setAccent } = useTheme();
  const { width } = useWindowDimensions();
  // Seven swatches share one row; each keeps at least a 44pt target.
  const pad = width < 390 ? 12 : CARD_PAD;
  const swatch = Math.max(44, Math.min(50, Math.floor((width - 40 - pad * 2) / accentOrder.length)));
  return <View style={{ backgroundColor: c.surface, borderRadius: radius.xxl, padding: pad, gap: 16,
    ...(c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
    <SegmentedControl options={modes} value={preference} onChange={setPreference} accessibilityLabel="Appearance" />
    <View style={{ gap: 10 }}>
      <Text style={{ color: c.ink2, fontSize: 13, fontWeight: '600', paddingHorizontal: 2 }}>Accent</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Accent color"
        style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 }}>
        {accentOrder.map(id => <Swatch key={id} id={id} size={swatch} color={accents[id][mode]}
          selected={id === accent} onPress={() => { if (id !== accent) setAccent(id); }} />)}
      </View>
    </View>
    {/* Keyed so the preview replays its entrance whenever the look changes. */}
    <Preview key={`${accent}-${mode}`} />
  </View>;
}

function Swatch({ id, size, color, selected, onPress }: {
  id: AccentId; size: number; color: string; selected: boolean; onPress: () => void;
}) {
  const { c } = useTheme();
  const on = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    on.value = withSpring(selected ? 1 : 0, springs.settle);
  }, [selected, on]);
  const ring = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: 0.72 + 0.28 * on.value }] }));
  const check = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: 0.4 + 0.6 * on.value }] }));
  const dot = size - 14;
  return <PressScale accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={accents[id].label}
    scaleTo={0.86} onPress={onPress} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size - 2, height: size - 2, borderRadius: size / 2,
      borderWidth: 2, borderColor: c.ink, boxShadow: `0px 0px 16px ${withAlpha(color, 0.6)}` }, ring]} />
    <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color, alignItems: 'center',
      justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong }}>
      <Animated.View style={check}><Feather name="check" size={16} color={readableInk(color)} /></Animated.View>
    </View>
  </PressScale>;
}

/** A small strip drawn in the current accent, so a change shows at once. */
function Preview() {
  const { c, mode, accent } = useTheme();
  const name = accents[accent].label;
  return <View accessible accessibilityLabel={`Preview: ${name} accent, ${mode} mode`}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: radius.xl,
      backgroundColor: c.surface2 }}>
    <View style={{ width: 64, height: 64, borderRadius: 18, overflow: 'hidden', backgroundColor: c.bg,
      alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: c.accent, boxShadow: `0px 0px 14px ${c.glow}` }} />
    </View>
    <View style={{ flex: 1, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: c.accentText, fontSize: 15, fontWeight: '700', letterSpacing: 1 }}>{name.toUpperCase()}</Text>
        <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '600' }}>{mode === 'dark' ? 'Dark' : 'Light'}</Text>
      </View>
      <SegmentedBar value={0.72} segments={18} height={12} accessibilityLabel="Accent preview bar" />
    </View>
  </View>;
}
