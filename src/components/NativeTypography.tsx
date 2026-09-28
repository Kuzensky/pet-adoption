import type { ReactNode } from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

const inter = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
};

function weightOf(style: TextProps['style']) {
  const weight = StyleSheet.flatten(style)?.fontWeight;
  if (weight === 'bold' || Number(weight) >= 700) return Number(weight) >= 800 ? inter.extrabold : inter.bold;
  if (Number(weight) >= 600) return inter.semibold;
  if (Number(weight) >= 500) return inter.medium;
  return inter.regular;
}

export function NativeText({ style, ...props }: TextProps) {
  return <Text {...props} style={[style, { fontFamily: weightOf(style) }]} />;
}

export function DisplayText({ children, style, ...props }: TextProps & { children?: ReactNode }) {
  return <Text {...props} style={[style, { fontFamily: 'BricolageGrotesque_800ExtraBold' } as TextStyle]}>{children}</Text>;
}
