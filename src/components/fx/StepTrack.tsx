import { useEffect } from 'react';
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
import { usePulse } from '../motion';
import { NativeText as Text } from '../NativeTypography';
import { glowFor } from './fxColor';

export type StepTrackProps = {
  steps: string[];
  /** Index of the current step; steps.length means every step is done. */
  current: number;
  /** 'danger' for ended pipelines (rejected, withdrawn). */
  tone?: 'accent' | 'danger';
  /** Hide step labels. */
  compact?: boolean;
  accessibilityLabel: string;
  /** Entrance delay in ms. */
  delay?: number;
};

function Step({ index, progress, pulse, isCurrent, isDone, fill, track, shadow }: {
  index: number; progress: SharedValue<number>; pulse: SharedValue<number>; isCurrent: boolean; isDone: boolean;
  fill: string; track: string; shadow: string | undefined;
}) {
  const bar = useAnimatedStyle(() => {
    const on = Math.min(1, Math.max(0, progress.value - index));
    return { opacity: on * (isDone ? 0.72 : 1), transform: [{ scaleX: 0.35 + 0.65 * on }] };
  }, [index, isDone]);
  // Only the current step breathes; finished steps stay calm.
  const halo = useAnimatedStyle(() => {
    const on = Math.min(1, Math.max(0, progress.value - index));
    return { opacity: isCurrent ? on * (0.45 + 0.55 * pulse.value) : 0 };
  }, [index, isCurrent]);
  return <View style={{ height: 6, borderRadius: 3, backgroundColor: track }}>
    {!!shadow && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 3, boxShadow: shadow }, halo]} />}
    <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 3, backgroundColor: fill, transformOrigin: 'left' }, bar]} />
  </View>;
}

/** Pipeline of segments; done steps fill, the current one glows. */
export function StepTrack({ steps, current, tone = 'accent', compact = false, accessibilityLabel, delay = 0 }: StepTrackProps) {
  const { c } = useTheme();
  const reduceMotion = useReducedMotion();
  const total = steps.length;
  const position = Math.max(-1, Math.min(Math.round(current), total));
  const filled = position >= total ? total : position + 1;
  const active = position >= 0 && position < total;
  const fill = tone === 'danger' ? c.danger : c.accent;
  const shadow = glowFor(c, tone === 'danger' ? c.danger : undefined, 12, 1.2);
  const progress = useSharedValue(0);
  const pulse = usePulse(active, 1800);

  useEffect(() => {
    progress.value = reduceMotion ? filled
      : withDelay(delay, withTiming(filled, { duration: 260 + filled * 140, easing: Easing.out(Easing.cubic) }));
  }, [filled, delay, reduceMotion, progress]);

  const status = active ? `Step ${position + 1} of ${total}: ${steps[position]}` : position >= total ? 'All steps done' : 'Not started';
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}
    accessibilityValue={{ min: 0, max: total, now: Math.max(0, filled), text: status }}
    style={{ flexDirection: 'row', gap: 4 }}>
    {steps.map((step, i) => {
      const isCurrent = i === position;
      const isDone = i < position;
      return <View key={`${step}-${i}`} style={{ flex: 1, gap: 8 }}>
        <Step index={i} progress={progress} pulse={pulse} isCurrent={isCurrent} isDone={isDone} fill={fill}
          track={c.surface3} shadow={shadow} />
        {!compact && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
          style={{ color: isCurrent ? c.ink : isDone ? c.ink2 : c.ink3, fontSize: 11, fontWeight: isCurrent ? '800' : '600' }}>
          {step}
        </Text>}
      </View>;
    })}
  </View>;
}
