import type { RefObject } from 'react';
import { BlurView } from 'expo-blur';
import { Link, usePathname, type Href } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../lib/theme';
import { Icon } from './ui';
import { NativeText as Text } from './NativeTypography';

type IconName = React.ComponentProps<typeof Icon>['name'];

const destinations: { href: Href; label: string; icon: IconName; activeIcon: IconName }[] = [
  { href: '/', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { href: '/pets', label: 'Find pets', icon: 'search-outline', activeIcon: 'search' },
  { href: '/activity', label: 'Activity', icon: 'time-outline', activeIcon: 'time' },
];

/** Top-level routes that show the floating pill navigation. */
export const dockPaths = ['/', '/pets', '/activity'];

const BLUE = Platform.OS === 'ios' ? '#2E5FB6' : colors.primary;

function DockLink({ href, label, icon, activeIcon, active }: (typeof destinations)[number] & { active: boolean }) {
  return (
    <Link href={href} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        // The active destination grows into a labelled pill; the others stay icon-only.
        style={active ? styles.activeItem : styles.item}
      >
        <Icon name={active ? activeIcon : icon} size={22} color={active ? '#FFFFFF' : colors.ink} />
        {active && <Text numberOfLines={1} style={styles.activeLabel}>{label}</Text>}
      </Pressable>
    </Link>
  );
}

/** Floating pill navigation for the top-level screens on iOS and Android. */
export function Dock({ blurTarget }: { blurTarget: RefObject<View | null> }) {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  if (!dockPaths.includes(path)) return null;
  return (
    // iOS's root SafeAreaView pads only the sides, so clear the home indicator here;
    // Android's already pads the bottom edge.
    <View pointerEvents="box-none" style={[styles.row, { bottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 12) : 12 }]}>
      <View style={styles.shadow}>
        <BlurView
          tint="light"
          intensity={80}
          blurMethod="dimezisBlurViewSdk31Plus"
          blurTarget={blurTarget}
          role="navigation"
          aria-label="Primary"
          style={styles.pill}
        >
          {destinations.map((item) => <DockLink key={item.label} {...item} active={path === item.href} />)}
        </BlurView>
      </View>
      <Link href="/report" asChild>
        <Pressable accessibilityRole="link" accessibilityLabel="Report an animal" style={styles.report}>
          <Icon name="add" size={30} color={colors.ink} />
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    zIndex: 10,
  },
  shadow: { borderRadius: 999, boxShadow: '0 10px 30px rgba(17,17,17,0.14)' },
  pill: {
    height: 64,
    borderRadius: 999,
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    backgroundColor: 'rgba(255,255,255,0.72)',
  },
  item: { width: 52, height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  // A fixed width fits the longest label ("Find pets"), so the pill and the
  // report button keep their position whichever destination is active.
  activeItem: {
    width: 136,
    height: 52,
    justifyContent: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: BLUE,
  },
  activeLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  report: {
    width: 64,
    height: 64,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Platform.OS === 'ios' ? '#FFD447' : colors.highlight,
    borderWidth: 1,
    borderColor: 'rgba(17,17,17,0.12)',
    boxShadow: '0 10px 30px rgba(17,17,17,0.14)',
  },
});
