import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useTheme } from '../../lib/appearance';
import { clamp01, glowFor } from './fxColor';

export type SegmentedBarProps = {
  /** Filled fraction, 0–1. */
  value: number;
  /** Number of segments. Default 24 (thin ticks); use 3–6 for chunky meters. */
  segments?: number;
  /** Bar height in points. Default 28. */
  height?: number;
  /** Fill color. Defaults to the theme accent. */
  color?: string;
  /** Glow under lit segments. Default true. */
  glow?: boolean;
  /** Gap between segments in points. Default 3. */
  gap?: number;
  /** Entrance delay in ms; segments light up one after another. */
  delay?: number;
  /** Read by screen readers, e.g. "7 of 11 pets in care". */
  accessibilityLabel: string;
  /**
   * Brighten toward the leading edge, like a light trail. Defaults to on for
   * thin-tick bars (more than 8 segments), off for chunky meters.
   */
  trail?: boolean;
  /** Thin marker just past the last lit segment. Same default as `trail`. */
  cursor?: boolean;
};

function Segment({ index, progress, color, track, radius, shadow, trail }: {
  index: number; progress: SharedValue<number>; color: string; track: string; radius: number;
  shadow: string | undefined; trail: boolean;
}) {
  const lit = useAnimatedStyle(() => {
    const p = progress.value;
    const on = Math.min(1, Math.max(0, p - index));
    // The trail is relative to the moving head, so it slides as the bar fills.
    const rel = Math.min(1, (index + 1) / Math.max(p, 1));
    return { opacity: on * (trail ? 0.3 + 0.7 * rel * rel : 1) };
  }, [index, trail]);
  return <View style={{ flex: 1, borderRadius: radius, backgroundColor: track }}>
    <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: color, boxShadow: shadow }, lit]} />
  </View>;
}

/** Horizontal progress made of discrete segments, lit left to right. */
export function SegmentedBar({ value, segments = 24, height = 28, color, glow = true, gap = 3, delay = 0,
  accessibilityLabel, trail, cursor }: SegmentedBarProps) {
  const { c } = useTheme();
  const reduceMotion = useReducedMotion();
  const count = Math.max(1, Math.round(segments));
  const fraction = clamp01(value);
  const lit = Math.round(fraction * count);
  const thin = count > 8;
  const showTrail = trail ?? thin;
  const showCursor = cursor ?? thin;
  const fill = color ?? c.accent;
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = lit;
      return;
    }
    const distance = Math.abs(lit - progress.value);
    progress.value = withDelay(delay, withTiming(lit, {
      duration: Math.min(1100, 180 + distance * (thin ? 34 : 120)),
      easing: Easing.out(Easing.cubic),
    }));
  }, [lit, delay, reduceMotion, progress, thin]);

  const segmentWidth = width > 0 ? (width - gap * (count - 1)) / count : 0;
  const radius = Math.min(height / 2, Math.max(2, thin ? segmentWidth / 2 : Math.min(10, height / 2)));
  const shadow = glow ? glowFor(c, color, Math.max(8, Math.min(18, height * 0.6))) : undefined;

  const marker = useAnimatedStyle(() => {
    const p = progress.value;
    const x = p * (segmentWidth + gap) - gap / 2 - 1;
    return { opacity: p > 0.05 && p < count - 0.05 && segmentWidth > 0 ? 1 : 0, transform: [{ translateX: x }] };
  }, [segmentWidth, gap, count]);

  return <View accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}
    accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
    onLayout={event => setWidth(event.nativeEvent.layout.width)}
    style={{ flexDirection: 'row', gap, height }}>
    {Array.from({ length: count }, (_, i) => <Segment key={i} index={i} progress={progress} color={fill}
      track={c.surface3} radius={radius} shadow={shadow} trail={showTrail} />)}
    {showCursor && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: -4, bottom: -4, width: 2,
      borderRadius: 1, backgroundColor: c.ink, boxShadow: glow ? glowFor(c, c.ink, 8, 0.6) : undefined }, marker]} />}
  </View>;
}
