import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import Animated, {
  Easing, FadeIn, FadeOut, SlideInDown, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../lib/appearance';
import { haptics, springs } from './motion';
import { Glass, liquidGlass } from './glass';
import { AppIcon } from './AppIcon';

const destinations: { href: Href; label: string; icon: React.ComponentProps<typeof Feather>['name'] }[] = [
  { href: '/', label: 'Home', icon: 'home' },
  { href: '/pets', label: 'Find Pets', icon: 'search' },
  { href: '/chat', label: 'Messages', icon: 'message-circle' },
  { href: '/activity', label: 'My Journey', icon: 'heart' },
  { href: '/profile', label: 'Profile', icon: 'user' },
];

/** Top-level routes that show the navigation bar. */
export const dockPaths = destinations.map(item => String(item.href));

const MARGIN = 20;
const PAD = 8;
const DOT = 6;
const COLLAPSED = 64;
const LENS = 48;
/** How long an opened bar waits for a choice before shrinking again. */
const AUTO_COLLAPSE_MS = 4000;

function DockItem({ item, active, onPress, expanded, activeColor, idleColor }: {
  item: (typeof destinations)[number]; active: boolean; onPress: () => void; expanded: boolean;
  activeColor: string; idleColor: string;
}) {
  // Selection shows as the filled icon and the lens gliding over; nothing pops or bounces.
  return <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={styles.slot}>
    <Pressable accessibilityRole="tab" accessibilityLabel={expanded || !active ? item.label : `${item.label}, open navigation`}
      accessibilityState={{ selected: active, expanded }} onPress={onPress} style={styles.press}>
      <Animated.View key={active ? 'on' : 'off'} entering={FadeIn.duration(220)}>
        <AppIcon name={item.icon} size={22} color={active ? activeColor : idleColor} active={active} />
      </Animated.View>
    </Pressable>
  </Animated.View>;
}

/**
 * Floating pill navigation. After a choice it shrinks to a circle showing the
 * current screen; tapping that circle widens it to every destination. A soft
 * lens and a glowing dot slide to the selected destination.
 */
export function Dock() {
  const path = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { c, dark, accent } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const fullWidth = width - MARGIN * 2;
  const slot = (fullWidth - PAD * 2) / destinations.length;
  const index = destinations.findIndex(item => item.href === path);

  // A Liquid Glass bar (frosted blur before iOS 26), so icons take the page's
  // own ink. The monochrome accent is black in light mode, which is exactly
  // the ink there.
  const activeColor = dark ? c.accent : accent === 'mono' ? c.ink : c.accentText;
  const idleColor = c.ink2;
  const dotColor = dark ? c.accent : accent === 'mono' ? c.ink : c.accent;
  const lensColor = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.06)';

  const center = expanded ? PAD + index * slot + slot / 2 : COLLAPSED / 2;
  const offset = useSharedValue(center);
  useEffect(() => {
    if (index >= 0) offset.value = withSpring(center, springs.settle);
  }, [index, center, offset]);
  useEffect(() => {
    if (!expanded) return;
    const timer = setTimeout(() => setExpanded(false), AUTO_COLLAPSE_MS);
    return () => clearTimeout(timer);
  }, [expanded]);
  // Timed (not sprung) width, so the bar never overshoots past the screen edges.
  const barWidth = useSharedValue(COLLAPSED);
  useEffect(() => {
    barWidth.value = withTiming(expanded ? fullWidth : COLLAPSED, { duration: 280, easing: Easing.out(Easing.cubic) });
  }, [expanded, fullWidth, barWidth]);
  const lensOpacity = useSharedValue(0);
  useEffect(() => {
    lensOpacity.value = withTiming(expanded ? 1 : 0, { duration: 200 });
  }, [expanded, lensOpacity]);

  const barStyle = useAnimatedStyle(() => ({ width: barWidth.value }));
  const dotStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value - DOT / 2 }] }));
  const lensStyle = useAnimatedStyle(() => ({
    opacity: lensOpacity.value,
    transform: [{ translateX: offset.value - LENS / 2 }, { scale: 0.85 + lensOpacity.value * 0.15 }],
  }));
  if (index < 0) return null;

  const choose = (i: number) => {
    if (!expanded) {
      haptics.soft();
      return setExpanded(true);
    }
    setExpanded(false);
    if (i === index) return;
    haptics.tap();
    // Replace, not push: switching destinations shouldn't build a back stack.
    router.replace(destinations[i].href);
  };
  const visible = expanded ? destinations : [destinations[index]];

  // Slides in rather than fading: glass under a parent at opacity 0 never renders.
  return <Animated.View entering={SlideInDown.springify(420).dampingRatio(1)} pointerEvents="box-none"
    // iOS's root safe area pads only the sides, so clear the home indicator here.
    style={[styles.row, { bottom: Platform.OS === 'ios' ? Math.max(insets.bottom - 6, 12) : 12 }]}>
    <Animated.View accessibilityRole="tablist"
      style={[styles.bar, barStyle, {
        paddingHorizontal: expanded ? PAD : 0,
        // Liquid Glass draws its own depth; the fallback gets a soft drop.
        boxShadow: liquidGlass ? undefined : dark ? `0px 12px 34px rgba(0,0,0,0.6), 0px 0px 28px ${c.glowSoft}`
          : '0px 12px 30px rgba(10,10,12,0.18)',
      }]}>
      <Glass interactive style={[StyleSheet.absoluteFill, { borderRadius: COLLAPSED / 2 }]} />
      <Animated.View pointerEvents="none" style={[styles.lens, { backgroundColor: lensColor }, lensStyle]} />
      {visible.map(item => {
        const i = destinations.indexOf(item);
        return <DockItem key={item.label} item={item} active={i === index} expanded={expanded}
          activeColor={activeColor} idleColor={idleColor} onPress={() => choose(i)} />;
      })}
      <Animated.View pointerEvents="none"
        style={[styles.dot, { backgroundColor: dotColor, boxShadow: `0px 0px 10px ${c.glow}` }, dotStyle]} />
    </Animated.View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: MARGIN, right: MARGIN, alignItems: 'center', zIndex: 10 },
  bar: {
    height: COLLAPSED,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    overflow: 'hidden',
  },
  slot: { flex: 1, height: 56 },
  press: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  lens: { position: 'absolute', left: 0, top: (COLLAPSED - LENS) / 2, width: LENS, height: LENS, borderRadius: LENS / 2 },
  dot: { position: 'absolute', left: 0, bottom: 7, width: DOT, height: DOT, borderRadius: DOT / 2 },
});
