import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '../lib/appearance';

/**
 * Two typefaces with separate jobs, registered in the root layout: Inter for
 * reading text and controls, Plus Jakarta Sans for headings, names and
 * numbers. A style's `fontWeight` chooses between them: 700 and up is Jakarta.
 */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

/**
 * The type scale. Sizes follow Apple's text styles, a notch smaller so screens
 * stay calm. Pass one as a style, or put it first in a style array and
 * override a field after it.
 */
export const typeScale = {
  /** Screen titles. */
  largeTitle: { fontSize: 30, lineHeight: 36, fontWeight: '800' },
  /** Hero headings: sign-in, confirmations, a profile name. */
  title: { fontSize: 26, lineHeight: 32, fontWeight: '800' },
  /** Large card headings. */
  title2: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  /** Section titles and list-row names. */
  headline: { fontSize: 16, lineHeight: 21, fontWeight: '700' },
  /** Reading text. */
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  /** Links and secondary actions. */
  callout: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  /** Supporting lines under a heading. */
  subhead: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  /** Metadata and fine print. */
  footnote: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  /** Pills and badges. */
  caption: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
} satisfies Record<string, TextStyle>;

function faceOf(weight: TextStyle['fontWeight']) {
  const value = weight === 'bold' ? 700 : Number(weight) || 400;
  if (value >= 800) return fonts.extrabold;
  if (value >= 700) return fonts.bold;
  if (value >= 600) return fonts.semibold;
  if (value >= 500) return fonts.medium;
  return fonts.regular;
}

/**
 * App text: Inter up to weight 600, Plus Jakarta Sans from 700. Text at 20pt
 * and larger tracks in by 2% unless the style sets its own letterSpacing,
 * because large type looks loose at its default spacing.
 */
export function NativeText({ style, ...props }: TextProps) {
  const { c } = useTheme();
  const flat = StyleSheet.flatten(style) ?? {};
  const size = flat.fontSize ?? 14;
  const tracking = flat.letterSpacing === undefined && size >= 20 ? { letterSpacing: -size * 0.02 } : null;
  return <Text {...props} style={[{ color: c.ink }, style, tracking, { fontFamily: faceOf(flat.fontWeight) }]} />;
}

/** Display headings in Plus Jakarta Sans ExtraBold. Pair with `typeScale.largeTitle` or `typeScale.title`. */
export function DisplayText({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[{ fontWeight: '800' }, style]} />;
}

/**
 * Numbers, codes and short labels in Plus Jakarta Sans Bold. Tabular figures
 * give every digit the same width, so a counting number doesn't jitter.
 */
export function NumberText({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[{ fontWeight: '700', fontVariant: ['tabular-nums'] }, style]} />;
}
