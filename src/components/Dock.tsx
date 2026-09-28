import type { RefObject } from 'react';
import { BlurView } from 'expo-blur';
import { Link, usePathname, type Href } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { bp, colors, radius, space, useInteraction, useLayout } from '../lib/theme';
import { Icon } from './ui';

const destinations: { href: Href; label: string; icon: React.ComponentProps<typeof Icon>['name'] }[] = [
  { href: '/', label: 'Home', icon: 'home' },
  { href: '/pets', label: 'Find pets', icon: 'search' },
  { href: '/activity', label: 'Activity', icon: 'time' },
];

function DockLink({ href, label, icon, active }: (typeof destinations)[number] & { active: boolean }) {
  const { active: touching, handlers } = useInteraction();
  return <Link href={href} asChild><Pressable accessibilityRole="link" accessibilityLabel={label}
    aria-current={active ? 'page' : undefined} {...handlers}
    style={StyleSheet.flatten({ flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center',
      borderRadius: radius.pill,
      backgroundColor: active ? 'rgba(46,95,182,0.12)' :
        touching ? 'rgba(255,255,255,0.45)' : 'transparent' })}>
    <Icon name={icon} size={26} color={active ? colors.primary : colors.ink} />
  </Pressable></Link>;
}

const styles = StyleSheet.create({
  row: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 10 },
  fallbackBar: { flex: 1, height: 68, borderRadius: 34, padding: 4, flexDirection: 'row', alignItems: 'center',
    overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)' },
  androidBubble: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.highlight, boxShadow: '0 8px 24px rgba(17,17,17,0.16)' },
});

function ReportContent() {
  return <Icon name="alert-circle" size={28} color={colors.danger} />;
}

/** Android and mobile web fallback; iOS renders all four destinations as native tabs. */
export function Dock({ blurTarget }: { blurTarget: RefObject<View | null> }) {
  const { width } = useLayout();
  const path = usePathname();
  if (Platform.OS === 'ios' || width >= bp.md || !['/', '/pets', '/activity'].includes(path)) return null;

  const links = destinations.map(item => <DockLink key={item.label} {...item} active={path === item.href} />);
  return <View pointerEvents="box-none" style={[styles.row, { left: space.md, right: space.md, bottom: space.sm }]}>
    <BlurView tint="light" intensity={70} blurMethod="dimezisBlurViewSdk31Plus" blurTarget={blurTarget}
      role="navigation" aria-label="Primary" style={styles.fallbackBar}>{links}</BlurView>
    <Link href="/report" asChild><Pressable accessibilityRole="link" accessibilityLabel="Report an animal"
      style={styles.androidBubble}><ReportContent /></Pressable></Link>
  </View>;
}
