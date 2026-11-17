import { useEffect, type ReactNode } from 'react';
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

export type DotGaugeProps = {
  /** Lit fraction, 0–1. */
  value: number;
  /** Width in points; height is about 0.62 × size. Default 160. */
  size?: number;
  /** Dots along the arc. Default 28. */
  dots?: number;
  /** Arc sweep in degrees, centered at the top. Default 220. */
  arc?: number;
  color?: string;
  glow?: boolean;
  delay?: number;
  /** Center content, e.g. a StatNumber. */
  children?: ReactNode;
  accessibilityLabel: string;
  /** Mark shape: round dots, or short radial dashes. Default 'dot'. */
  mark?: 'dot' | 'dash';
};

function Mark({ index, x, y, angle, dot, dash, progress, color, track, shadow }: {
  index: number; x: number; y: number; angle: number; dot: number; dash: boolean;
  progress: SharedValue<number>; color: string; track: string; shadow: string | undefined;
}) {
  const w = dot;
  const h = dash ? dot * 2.2 : dot;
  const lit = useAnimatedStyle(() => {
    const on = Math.min(1, Math.max(0, progress.value - index));
    return { opacity: on, transform: [{ scale: 0.55 + 0.45 * on }] };
  }, [index]);
  return <View style={{ position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: w / 2,
    backgroundColor: track, transform: [{ rotate: `${angle + 90}deg` }] }}>
    <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: w / 2, backgroundColor: color, boxShadow: shadow }, lit]} />
  </View>;
}

/** Dotted arc gauge; lit dots sweep in from the left. */
export function DotGauge({ value, size = 160, dots = 28, arc = 220, color, glow = true, delay = 0, children,
  accessibilityLabel, mark = 'dot' }: DotGaugeProps) {
  const { c } = useTheme();
  const reduceMotion = useReducedMotion();
  const count = Math.max(2, Math.round(dots));
  const sweep = Math.max(20, Math.min(340, arc));
  const fraction = clamp01(value);
  const target = fraction * count;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = reduceMotion ? target : withDelay(delay, withTiming(target, { duration: 1100, easing: Easing.out(Easing.cubic) }));
  }, [target, delay, reduceMotion, progress]);

  const dot = Math.max(4, Math.round(size / 26));
  const dash = mark === 'dash';
  const pad = (dash ? dot * 1.1 : dot / 2) + 2;
  const r = size / 2 - pad;
  const cx = size / 2;
  const cy = pad + r;
  // Lowest point of an arc centered at the top is at its two ends.
  const height = Math.ceil(cy + Math.max(0, -Math.cos(((sweep / 2) * Math.PI) / 180)) * r + pad);
  const start = -90 - sweep / 2;
  const fill = color ?? c.accent;
  const shadow = glow ? glowFor(c, color, Math.max(6, dot * 1.6)) : undefined;

  return <View accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}
    accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }} style={{ width: size, height }}>
    {Array.from({ length: count }, (_, i) => {
      const angle = start + (sweep * i) / (count - 1);
      const rad = (angle * Math.PI) / 180;
      return <Mark key={i} index={i} x={cx + r * Math.cos(rad)} y={cy + r * Math.sin(rad)} angle={angle} dot={dot} dash={dash}
        progress={progress} color={fill} track={c.surface3} shadow={shadow} />;
    })}
    {!!children && <View pointerEvents="box-none" style={{ position: 'absolute', left: pad + dot, right: pad + dot,
      top: pad + r * 0.28, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>{children}</View>}
  </View>;
}
