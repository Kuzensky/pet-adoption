import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Link, type Href } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../../lib/appearance';
import { withAlpha } from '../../../lib/theme';
import { PressScale } from '../../../components/motion';
import { NativeText as Text } from '../../../components/NativeTypography';
import type { FeatherName } from '../../../components/NativeUI';
import { DogMascot } from '../../../components/DogMascot';
import { StatNumber } from '../../../components/fx';

const RADIUS = 28;

/** Icon in a circle, top-left of each shortcut. */
function Badge({ icon, bg, color }: { icon: FeatherName; bg: string; color: string }) {
  return <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
    <Feather name={icon} size={19} color={color} />
  </View>;
}

/**
 * Pressable shortcut card. The outer layer carries the glow (so it is never
 * clipped); the inner layer clips the decoration to the rounded shape.
 */
function Shortcut({ href, label, bg, square, glow, decor, children }: {
  href: Href; label: string; bg: string; square?: boolean; glow?: string; decor: ReactNode; children: ReactNode;
}) {
  const { c } = useTheme();
  const outer: ViewStyle = square ? { width: '48%', aspectRatio: 1 } : { width: '100%', minHeight: 100 };
  const lifted: ViewStyle = c.mode === 'dark' || bg === c.inverse
    ? { borderWidth: bg === c.inverse ? 0 : StyleSheet.hairlineWidth, borderColor: c.line }
    : { boxShadow: c.raised };
  return <Link href={href} asChild>
    <PressScale accessibilityRole="link" accessibilityLabel={label} haptic="soft" scaleTo={0.965}
      style={{ ...outer, borderRadius: RADIUS, boxShadow: glow ?? lifted.boxShadow }}>
      <View style={{ flex: 1, borderRadius: RADIUS, overflow: 'hidden', backgroundColor: bg, padding: 16,
        ...(square ? { justifyContent: 'space-between' } : { flexDirection: 'row', alignItems: 'center', gap: 14 }),
        borderWidth: lifted.borderWidth ?? 0, borderColor: lifted.borderColor }}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>{decor}</View>
        {children}
      </View>
    </PressScale>
  </Link>;
}

/** A live dot with a ring that keeps expanding outward, like a signal. */
function Beacon({ color, size = 10 }: { color: string; size?: number }) {
  const reduceMotion = useReducedMotion();
  const ring = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    ring.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(ring);
  }, [reduceMotion, ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - ring.value), transform: [{ scale: 1 + ring.value * 2.6 }] }));
  return <View style={{ width: size, height: size }}>
    <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, ringStyle]} />
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, boxShadow: `0px 0px 10px ${color}` }} />
  </View>;
}

/** Three dots that brighten in turn, as if someone is typing. */
function TypingDots({ color }: { color: string }) {
  return <View style={{ flexDirection: 'row', gap: 4 }}>
    {[0, 1, 2].map(i => <TypingDot key={i} index={i} color={color} />)}
  </View>;
}

function TypingDot({ index, color }: { index: number; color: string }) {
  const reduceMotion = useReducedMotion();
  const lit = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    // A brightness wave only: the dots stay put instead of hopping.
    lit.value = withDelay(index * 140, withRepeat(withSequence(
      withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 260, easing: Easing.in(Easing.quad) }),
      withTiming(0, { duration: 420 }),
    ), -1, false));
    return () => cancelAnimation(lit);
  }, [index, reduceMotion, lit]);
  const style = useAnimatedStyle(() => ({ opacity: 0.35 + lit.value * 0.65 }));
  return <Animated.View style={[{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }, style]} />;
}

/** Concentric hairline rings, a quiet geometric decoration. */
function Rings({ color, size }: { color: string; size: number }) {
  return <>
    {[1, 0.68, 0.38].map(scale => <View key={scale} style={{ position: 'absolute', width: size * scale, height: size * scale,
      borderRadius: (size * scale) / 2, borderWidth: 1, borderColor: color,
      top: (size - size * scale) / 2, left: (size - size * scale) / 2 }} />)}
  </>;
}

/**
 * The four Home shortcuts the user asked for: Browse pets and Report an animal
 * as squares, Chat and Volunteer as full-width rectangles.
 */
export function HomeShortcuts({ available }: { available: number | null }) {
  const { c } = useTheme();

  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Shortcut square href="/pets" bg={c.highlightSoft} glow={`0px 8px 28px ${c.highlight}40`}
        label={available === null ? 'Browse pets' : `Browse pets, ${available} available`}
        decor={<>
          <View style={{ position: 'absolute', right: -14, bottom: -10 }}><DogMascot size={100} /></View>
        </>}>
        <Badge icon="search" bg={c.highlight} color={c.onHighlight} />
        <View style={{ maxWidth: '64%' }}>
          {available === null ? <Text style={{ fontSize: 32, lineHeight: 38 }}> </Text> :
            <StatNumber value={available} size={32} glow accessibilityLabel={`${available}`} />}
          <Text style={{ fontSize: 15, fontWeight: '700' }}>Browse pets</Text>
        </View>
      </Shortcut>

      <Shortcut square href="/report" label="Report an animal" bg={c.surface}
        decor={<View style={{ position: 'absolute', right: -34, top: -34, width: 128, height: 128 }}>
          <Rings color={c.lineStrong} size={128} />
          <View style={{ position: 'absolute', top: 59, left: 59 }}><Beacon color={c.accent} /></View>
        </View>}>
        <Badge icon="alert-triangle" bg={c.inverse} color={c.onInverse} />
        <View style={{ gap: 2 }}>
          <Text style={{ fontSize: 15, fontWeight: '700' }}>Report an animal</Text>
          <Text style={{ color: c.ink2, fontSize: 12 }}>Private and safe</Text>
        </View>
      </Shortcut>
    </View>

    <Shortcut href="/chat" label="Chat with the shelter" bg={c.inverse}
      decor={<>
        <View style={{ position: 'absolute', right: 22, top: 18, width: 72, height: 32, borderRadius: 16,
          backgroundColor: withAlpha(c.onInverse, 0.1) }} />
        <View style={{ position: 'absolute', right: 52, top: 52, width: 58, height: 30, borderRadius: 15,
          borderBottomRightRadius: 5, backgroundColor: c.onInverse, alignItems: 'center', justifyContent: 'center' }}>
          <TypingDots color={c.inverse} />
        </View>
      </>}>
      <Badge icon="message-circle" bg={c.onInverse} color={c.inverse} />
      <View style={{ flex: 1, gap: 2, paddingRight: 120 }}>
        <Text numberOfLines={2} style={{ color: c.onInverse, fontSize: 15, fontWeight: '700' }}>Chat with the shelter</Text>
        <Text style={{ color: withAlpha(c.onInverse, 0.72), fontSize: 12 }}>Ask about a pet</Text>
      </View>
    </Shortcut>

    <Shortcut href="/volunteer" label="Volunteer" bg={c.surface}
      decor={null}>
      <Badge icon="heart" bg={c.highlight} color={c.onHighlight} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 15, fontWeight: '700' }}>Volunteer</Text>
        <Text style={{ color: c.ink2, fontSize: 12 }}>Help care for our pets</Text>
      </View>
      <Feather name="arrow-up-right" size={18} color={c.ink3} />
    </Shortcut>
  </View>;
}
