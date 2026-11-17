import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useTheme } from '../../lib/appearance';
import { usePulse } from '../motion';
import { glowFor } from './fxColor';

export type GlowProps = {
  children?: ReactNode;
  /** Glow color. Defaults to the theme glow. */
  color?: string;
  /** Blur radius in points. Default 24. */
  radius?: number;
  /** Breathes slowly when true. Off under Reduce Motion. */
  pulse?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Corner radius of the glow; defaults to `style.borderRadius`, else 24. Use 999 around circles. */
  borderRadius?: number;
  /** Opacity multiplier, 0–1.5. Default 1. */
  intensity?: number;
};

/**
 * Soft colored light around its child (boxShadow on iOS and Android). The
 * light sits on its own layer, so pulsing never fades the child itself.
 */
export function Glow({ children, color, radius = 24, pulse = false, style, borderRadius, intensity = 1 }: GlowProps) {
  const { c } = useTheme();
  const breath = usePulse(pulse, 2400);
  const flat = StyleSheet.flatten(style) ?? {};
  const corner = borderRadius ?? (typeof flat.borderRadius === 'number' ? flat.borderRadius : 24);
  const shadow = glowFor(c, color, radius, intensity);
  const layer = useAnimatedStyle(() => pulse
    ? { opacity: 0.5 + 0.5 * breath.value, transform: [{ scale: 1 + 0.04 * breath.value }] }
    : { opacity: 1, transform: [{ scale: 1 }] });
  return <View style={style}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: corner, boxShadow: shadow }, layer]} />
    {children}
  </View>;
}
