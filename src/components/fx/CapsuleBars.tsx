import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../lib/appearance';
import { NativeText as Text } from '../NativeTypography';
import { clamp01, glowFor, rgbaOf } from './fxColor';

export type CapsuleBarsProps = {
  /** Fill of each capsule, 0–1, bottom to top. */
  values: number[];
  /** Optional caption under each capsule. */
  labels?: string[];
  /** Capsule height in points. Default 64. */
  height?: number;
  /** Capsule width in points. Default 22. */
  width?: number;
  color?: string;
  glow?: boolean;
  delay?: number;
  accessibilityLabel: string;
  /** Space between capsules in points. Default 6. */
  gap?: number;
};

/**
 * Capsules for a meter (`meterValues(6.4, 8)`) or a small bar chart, one
 * value per capsule.
 */
export function meterValues(value: number, total: number) {
  return Array.from({ length: Math.max(0, Math.round(total)) }, (_, i) => clamp01(value - i));
}

// Critically damped and clamped: bars rise to their level without bouncing.
const fillSpring = { duration: 520, dampingRatio: 1, overshootClamping: true };

function Capsule({ value, index, height, width, color, track, shadow, delay, label, labelColor, sheen }: {
  value: number; index: number; height: number; width: number; color: string; track: string;
  shadow: string | undefined; delay: number; label?: string; labelColor: string; sheen: string;
}) {
  const reduceMotion = useReducedMotion();
  const level = useSharedValue(0);
  useEffect(() => {
    const target = clamp01(value) * height;
    level.value = reduceMotion ? target : withDelay(delay + index * 70, withSpring(target, fillSpring));
  }, [value, height, delay, index, reduceMotion, level]);
  // Clamped as well, so the fill can never leave its capsule.
  const fill = useAnimatedStyle(() => ({ height: Math.max(0, Math.min(height, level.value)) }), [height]);
  const halo = useAnimatedStyle(() => ({ height: Math.max(0, Math.min(height, level.value)) }), [height]);
  const radius = width / 2;
  return <View style={{ alignItems: 'center', gap: 6 }}>
    <View style={{ width, height }}>
      {/* Glow lives outside the clipped capsule, so it can spill past the edges. */}
      {!!shadow && <Animated.View pointerEvents="none"
        style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, borderRadius: radius, boxShadow: shadow }, halo]} />}
      <View style={{ width, height, borderRadius: radius, backgroundColor: track, overflow: 'hidden', justifyContent: 'flex-end' }}>
        <Animated.View style={[{ width, borderRadius: radius, overflow: 'hidden' }, fill]}>
          <LinearGradient colors={[color, rgbaOf(color, 0.5)]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill} />
          <View style={{ position: 'absolute', top: 3, left: width * 0.28, right: width * 0.28, height: 3, borderRadius: 2,
            backgroundColor: sheen }} />
        </Animated.View>
      </View>
    </View>
    {!!label && <Text numberOfLines={1} style={{ color: labelColor, fontSize: 11, fontWeight: '600' }}>{label}</Text>}
  </View>;
}

/** Vertical rounded capsules that fill from the bottom, like a level meter. */
export function CapsuleBars({ values, labels, height = 64, width = 22, color, glow = true, delay = 0, accessibilityLabel,
  gap = 6 }: CapsuleBarsProps) {
  const { c } = useTheme();
  const fill = color ?? c.accent;
  const shadow = glow ? glowFor(c, color, Math.max(10, width * 0.7)) : undefined;
  // A thin highlight near the top of each fill, like light on glass.
  const sheen = c.mode === 'dark' ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.45)';
  return <View accessible accessibilityLabel={accessibilityLabel} style={{ flexDirection: 'row', gap, alignItems: 'flex-end' }}>
    {values.map((v, i) => <Capsule key={i} index={i} value={v} height={height} width={width} color={fill} track={c.surface3}
      shadow={shadow} delay={delay} label={labels?.[i]} labelColor={c.ink2} sheen={sheen} />)}
  </View>;
}
