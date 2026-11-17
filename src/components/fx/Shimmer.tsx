import { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../lib/appearance';
import { withAlpha } from '../../lib/theme';

export type ShimmerProps = {
  /** Size and radius of the placeholder block. */
  style?: StyleProp<ViewStyle>;
};

/** Loading placeholder: a block with a soft sheen sweeping across it. */
export function Shimmer({ style }: ShimmerProps) {
  const { c } = useTheme();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const band = Math.max(96, width * 0.6);
  const x = useSharedValue(-band);

  useEffect(() => {
    cancelAnimation(x);
    x.value = -band;
    if (!width || reduceMotion) return;
    x.value = withRepeat(withTiming(width, { duration: 1300 + width * 1.6, easing: Easing.inOut(Easing.quad) }), -1, false);
    return () => cancelAnimation(x);
  }, [width, band, reduceMotion, x]);

  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  // A band lighter than the block in either theme, fading out at both edges.
  const sheen = c.mode === 'dark' ? c.surface3 : c.surface;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading"
    onLayout={event => setWidth(event.nativeEvent.layout.width)}
    style={[{ backgroundColor: c.surface2, borderRadius: 22, overflow: 'hidden' }, style]}>
    {width > 0 && !reduceMotion && <Animated.View pointerEvents="none"
      style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: band }, sweep]}>
      <LinearGradient colors={[withAlpha(sheen, 0), sheen, withAlpha(sheen, 0)]} start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
    </Animated.View>}
  </View>;
}
