import { type ComponentRef, forwardRef, useEffect, useRef, useState } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  LinearTransition,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

/**
 * Shared motion language: things glide to rest and never bounce. Every spring
 * is critically damped (dampingRatio 1, the fastest settle with no overshoot)
 * and clamped, so even an interrupted animation can't swing past its target.
 * `duration` is perceptual; Reanimated spends about half as long again on the
 * invisible tail. Reanimated follows the device's Reduce Motion setting for
 * layout animations, so entrances settle instantly there.
 */
export const springs = {
  /** Finger down: a quick, firm squeeze. */
  press: { duration: 140, dampingRatio: 1, overshootClamping: true },
  /** Finger up: eases back to full size. */
  release: { duration: 260, dampingRatio: 1, overshootClamping: true },
  /** Indicators and sliding selections. */
  settle: { duration: 320, dampingRatio: 1, overshootClamping: true },
  /** Slow drifts and large surfaces. */
  gentle: { duration: 520, dampingRatio: 1, overshootClamping: true },
};

/** Layout changes: rows and cards glide to their new place without overshooting. */
export const reflow = LinearTransition.springify(320).dampingRatio(1);

export const durations = { micro: 120, short: 220, base: 360, long: 640 };

/** Expo-out: fast start, long soft landing. */
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

export const haptics = {
  tap: () => void Haptics.selectionAsync().catch(() => {}),
  soft: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {}),
  firm: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  success: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  warn: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
};
export type HapticName = keyof typeof haptics;

/**
 * Staggered entrance for lists and stacked sections: each item rises and
 * fades in a beat after the previous one. Pass the item's index.
 */
export function rise(index = 0, { delay = 0, step = 55 }: { delay?: number; step?: number } = {}) {
  return FadeInDown.duration(520).delay(delay + Math.min(index, 10) * step).easing(easeOut);
}

/** Plain fade-in for overlays and images. */
export function fade(delay = 0) {
  return FadeIn.duration(durations.base).delay(delay);
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** How far the control shrinks while held. */
  scaleTo?: number;
  /** Haptic played on press, or false for none. */
  haptic?: HapticName | false;
};

/**
 * Pressable that squeezes while held and eases back on release, with a
 * light haptic. Works as the child of `<Link asChild>`.
 */
export const PressScale = forwardRef<ComponentRef<typeof Pressable>, PressScaleProps>(function PressScale(
  { style, scaleTo = 0.96, haptic = 'tap', onPressIn, onPressOut, onPress, children, ...rest },
  ref,
) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <AnimatedPressable
    ref={ref}
    {...rest}
    onPressIn={event => { scale.value = withSpring(scaleTo, springs.press); onPressIn?.(event); }}
    onPressOut={event => { scale.value = withSpring(1, springs.release); onPressOut?.(event); }}
    onPress={event => { if (haptic) haptics[haptic](); onPress?.(event); }}
    style={[style, animated]}>
    {children}
  </AnimatedPressable>;
});

/**
 * Counts from the previous value to `target` with an ease-out curve. Returns
 * the in-between number; round or format it at the call site.
 */
export function useCountUp(target: number, { duration = 900, delay = 0 }: { duration?: number; delay?: number } = {}) {
  const reduceMotion = useReducedMotion();
  const [value, setValue] = useState(reduceMotion ? target : 0);
  const latest = useRef(value);
  useEffect(() => {
    if (reduceMotion) {
      latest.current = target;
      setValue(target);
      return;
    }
    const from = latest.current;
    const start = Date.now() + delay;
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, Math.max(0, (Date.now() - start) / duration));
      const next = from + (target - from) * (1 - Math.pow(1 - t, 3));
      latest.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, delay, reduceMotion]);
  return value;
}

/**
 * A 0→1→0 breathing value for glows and live indicators. Stays at 0 when
 * Reduce Motion is on.
 */
export function usePulse(enabled = true, period = 1800) {
  const reduceMotion = useReducedMotion();
  const value = useSharedValue(0);
  useEffect(() => {
    if (!enabled || reduceMotion) {
      cancelAnimation(value);
      value.value = 0;
      return;
    }
    value.value = withRepeat(withTiming(1, { duration: period, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(value);
  }, [enabled, period, reduceMotion, value]);
  return value;
}
