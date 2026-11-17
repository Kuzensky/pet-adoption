import { Text, type StyleProp, type TextStyle } from 'react-native';
import { useTheme } from '../../lib/appearance';
import { useCountUp } from '../motion';
import { NumberText } from '../NativeTypography';
import { rgbaOf } from './fxColor';

export type StatNumberProps = {
  value: number;
  prefix?: string;
  /** e.g. '%'. */
  suffix?: string;
  /** Font size in points. Default 28. */
  size?: number;
  color?: string;
  /** Accent glow behind the digits. */
  glow?: boolean;
  /** Count-up length in ms. Default 900. */
  duration?: number;
  delay?: number;
  /** Formats the in-between value; defaults to a rounded integer. */
  format?: (value: number) => string;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  /** Font size of the suffix, e.g. a smaller unit. Defaults to `size`. */
  suffixSize?: number;
};

/** A stat number in Plus Jakarta Sans that counts up when it appears or changes. */
export function StatNumber({ value, prefix = '', suffix = '', size = 28, color, glow = false, duration, delay,
  format = n => String(Math.round(n)), style, accessibilityLabel, suffixSize }: StatNumberProps) {
  const { c } = useTheme();
  const shown = useCountUp(value, { duration, delay });
  const dark = c.mode === 'dark';
  // Dark: a wide soft halo. Light: a tight tinted bloom, so digits stay crisp.
  const radius = dark ? Math.max(10, size * 0.4) : Math.max(4, size * 0.14);
  // iOS clips a text shadow to the text's own box, which shows as a hard-edged
  // rectangle. Padding by the blur radius (and pulling the layout back with a
  // matching negative margin) gives the halo room to fade out.
  const room = Math.ceil(radius);
  const halo: TextStyle | null = glow ? {
    textShadowColor: color ? rgbaOf(color, dark ? 0.6 : 0.3) : dark ? c.glow : rgbaOf(c.glowSoft, 1.8),
    textShadowRadius: radius,
    textShadowOffset: { width: 0, height: dark ? 0 : 1 },
    padding: room,
    margin: -room,
  } : null;
  return <NumberText accessibilityLabel={accessibilityLabel ?? `${prefix}${format(value)}${suffix}`}
    style={[{ fontSize: size, lineHeight: Math.round(size * 1.2), color: color ?? c.ink }, halo, style]}>
    {prefix}{format(shown)}
    {!!suffix && (suffixSize && suffixSize !== size
      ? <Text style={{ fontSize: suffixSize }}>{suffix}</Text>
      : suffix)}
  </NumberText>;
}
