import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { useTheme } from '../../lib/appearance';
import { radius } from '../../lib/theme';
import { fonts } from '../../components/NativeTypography';
import { PressScale, springs } from '../../components/motion';
import type { FeatherName } from '../../components/NativeUI';

const PAD = 4;

export type SegmentOption<T extends string> = { value: T; label: string; icon?: FeatherName };

/**
 * One-of-N control on a sunken track. The inverted pill springs to the chosen
 * segment, and each label fades between ink and pill colors as it passes.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel }: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex(option => option.value === value));
  const segment = width ? (width - PAD * 2) / options.length : 0;
  const x = useSharedValue(0);
  const size = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!segment) return;
    size.value = segment;
    if (!placed.current) {
      // First layout: start on the current choice instead of sliding in.
      placed.current = true;
      x.value = index * segment;
      return;
    }
    x.value = withSpring(index * segment, springs.settle);
  }, [index, segment, x, size]);
  const pill = useAnimatedStyle(() => ({ width: size.value, transform: [{ translateX: x.value }] }));

  return <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}
    onLayout={event => setWidth(event.nativeEvent.layout.width)}
    style={{ flexDirection: 'row', padding: PAD, borderRadius: radius.pill, backgroundColor: c.surface2 }}>
    {segment > 0 && <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: PAD, bottom: PAD, left: PAD,
      borderRadius: radius.pill, backgroundColor: c.inverse, boxShadow: `0px 0px 18px ${c.glowSoft}` }, pill]} />}
    {options.map((option, i) => <Segment key={option.value} option={option} index={i} selected={i === index}
      x={x} size={size} onPress={() => { if (option.value !== value) onChange(option.value); }} />)}
  </View>;
}

function Segment<T extends string>({ option, index, selected, x, size, onPress }: {
  option: SegmentOption<T>; index: number; selected: boolean;
  x: SharedValue<number>; size: SharedValue<number>; onPress: () => void;
}) {
  const { c } = useTheme();
  const idle = c.ink2;
  const active = c.onInverse;
  // 1 while the pill sits under this segment, falling to 0 a segment away.
  const cover = useDerivedValue(() => {
    if (!size.value) return selected ? 1 : 0;
    return Math.max(0, 1 - Math.abs(x.value - index * size.value) / size.value);
  }, [index, selected]);
  const label = useAnimatedStyle(() => ({ color: interpolateColor(cover.value, [0, 1], [idle, active]) }), [idle, active]);
  const onIcon = useAnimatedStyle(() => ({ opacity: cover.value }));
  const offIcon = useAnimatedStyle(() => ({ opacity: 1 - cover.value }));
  return <PressScale accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={option.label}
    scaleTo={0.94} onPress={onPress}
    style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
      paddingHorizontal: 6, borderRadius: radius.pill }}>
    {!!option.icon && <View style={{ width: 15, height: 15 }}>
      <Animated.View style={[{ position: 'absolute' }, offIcon]}><Feather name={option.icon} size={15} color={idle} /></Animated.View>
      <Animated.View style={[{ position: 'absolute' }, onIcon]}><Feather name={option.icon} size={15} color={active} /></Animated.View>
    </View>}
    <Animated.Text numberOfLines={1} adjustsFontSizeToFit
      style={[{ fontFamily: fonts.bold, fontSize: 13 }, label]}>{option.label}</Animated.Text>
  </PressScale>;
}
