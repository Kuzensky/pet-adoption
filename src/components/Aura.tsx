import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { BlurMask, Canvas, Circle } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../lib/appearance';
import { withAlpha } from '../lib/theme';

/**
 * Soft light behind the first-launch journey: blurred washes of the brand blue
 * and yellow that fade into the white canvas, like morning light. Decorative
 * only; it never takes touches or adds to the accessibility tree.
 */
export function Aura({ height = 520, placement = 'top' }: { height?: number; placement?: 'top' | 'center' }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const centered = placement === 'center';
  const washes = [
    { x: width * 0.12, y: centered ? height * 0.38 : height * 0.12, r: width * 0.42, color: withAlpha(c.accent, 0.20) },
    { x: width * 0.9, y: centered ? height * 0.3 : height * 0.2, r: width * 0.36, color: withAlpha(c.highlight, 0.42) },
    { x: width * 0.55, y: centered ? height * 0.62 : height * 0.46, r: width * 0.48, color: withAlpha('#A9C2F2', 0.34) },
  ];
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants"
    style={[StyleSheet.absoluteFill, { height }]}>
    <Canvas style={{ width, height }}>
      {washes.map((wash, index) => <Circle key={index} cx={wash.x} cy={wash.y} r={wash.r} color={wash.color}>
        <BlurMask blur={width * 0.16} style="normal" />
      </Circle>)}
    </Canvas>
    {/* Fade into the canvas so content below sits on clean white. */}
    <LinearGradient colors={[withAlpha(c.bg, 0), c.bg]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.35 }} />
  </View>;
}
