import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { DisplayText, NativeText as Text } from '../../components/NativeTypography';
import { fade, rise, springs, useCountUp } from '../../components/motion';
import { SegmentedBar, StatNumber } from '../../components/fx';
import { GlowingMark } from './GlowingMark';
import { useTheme } from '../../lib/appearance';
import { useAuth } from '../auth/provider';
import { destinationAfterIntro } from './flow';
import { useOnboarding } from './state';
import { usePersonalProfile } from './usePersonalProfile';

/** The loading bar fills a little before the brand moment ends, then holds full. */
const INTRO_MS = 1800;
const FILL_MS = 1500;
const SEGMENTS = 32;

export default function IntroScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const reduceMotion = useReducedMotion();
  const { ready, complete } = useOnboarding();
  const { user, loading } = useAuth();
  const profile = usePersonalProfile();
  const [animationDone, setAnimationDone] = useState(false);
  const progress = useCountUp(1, { duration: FILL_MS, delay: 150 });

  // The mark drops in, untwists, and glides to rest.
  const entered = useSharedValue(reduceMotion ? 1 : 0);
  const spin = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      entered.value = 1;
    } else {
      entered.value = withSpring(1, springs.gentle);
      // The small loader icon turns while the bar fills.
      spin.value = withDelay(150, withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1, false));
    }
    const timer = setTimeout(() => setAnimationDone(true), reduceMotion ? 450 : INTRO_MS);
    return () => {
      clearTimeout(timer);
      cancelAnimation(spin);
    };
  }, [entered, spin, reduceMotion]);

  useEffect(() => {
    if (!animationDone || !ready || loading || (!!user && profile.isPending)) return;
    router.replace(destinationAfterIntro(complete, !!user, !!profile.data?.completed_at));
  }, [animationDone, ready, loading, complete, user?.id, profile.isPending, profile.data?.completed_at, router]);

  const markStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, entered.value * 1.4),
    transform: [
      { translateY: (1 - entered.value) * 30 },
      { scale: 0.6 + 0.4 * entered.value },
      { rotate: `${(1 - entered.value) * -12}deg` },
    ],
  }));
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));

  return <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top,
    paddingBottom: Math.max(insets.bottom, 18), paddingHorizontal: 24, justifyContent: 'center', alignItems: 'center' }}>
    {/* A dithered halo of the accent behind the mark. */}
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: '18%', height: 420 }}>
    </View>

    <Animated.View style={markStyle}>
      <GlowingMark size={168} radius={44} />
    </Animated.View>
    <Animated.View entering={rise(2, { delay: 200 })} style={{ alignItems: 'center', gap: 8, marginTop: 30 }}>
      <DisplayText accessibilityRole="header" style={{ fontSize: 40, lineHeight: 46 }}>PawLink</DisplayText>
      <Text style={{ color: c.ink2, fontSize: 14, textAlign: 'center' }}>Good homes start with good introductions.</Text>
    </Animated.View>

    {/* Loader, like a boot screen: label and percent above a segmented bar. */}
    <Animated.View entering={fade(300)} style={{ position: 'absolute', left: 24, right: 24,
      bottom: Math.max(insets.bottom + 18, 30), gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Animated.View style={spinStyle}><Feather name="loader" size={15} color={c.ink2} /></Animated.View>
          <Text style={{ color: c.ink2, fontSize: 14, fontWeight: '600' }}>Loading</Text>
        </View>
        <StatNumber value={100} suffix="%" size={15} duration={FILL_MS} delay={150} glow accessibilityLabel="Loading" />
      </View>
      {/* Quantized to whole segments, so the bar re-renders once per segment, not every frame. */}
      <SegmentedBar value={Math.round(progress * SEGMENTS) / SEGMENTS} segments={SEGMENTS} height={12}
        accessibilityLabel="Loading PawLink" />
    </Animated.View>
  </View>;
}
