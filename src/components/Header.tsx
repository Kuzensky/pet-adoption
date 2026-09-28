import { useRef, useState } from 'react';
import { Link, usePathname, useRouter, type Href } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useAuth } from '../modules/auth/provider';
import { errorMessage } from '../modules/pets/api';
import { isDemo } from '../lib/supabase';
import { bp, colors, radius, space, useInteraction, useLayout } from '../lib/theme';
import { Button, Icon, MenuItem, Popover } from './ui';
import { Wordmark } from './Wordmark';
import { nativeColors } from './NativeUI';

const publicLinks: { href: Href; label: string }[] = [
  { href: '/', label: 'Home' },
  { href: '/pets', label: 'Find pets' },
  { href: '/about', label: 'How it works' },
  { href: '/volunteer', label: 'Volunteer' },
];
const titles: Record<string, string> = {
  '/pets': 'Find pets', '/activity': 'Activity', '/report': 'Report an animal',
  '/settings': 'Settings', '/profile': 'Account', '/volunteer': 'Volunteer', '/about': 'How it works',
  '/privacy': 'Privacy', '/auth': 'Account',
};

function AccountActions() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [anchor, setAnchor] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const trigger = useRef<View>(null);
  const router = useRouter();
  const navigate = (href: Href) => { setOpen(false); router.push(href); };
  const accountTrigger = <Pressable ref={trigger} accessibilityRole="button"
      accessibilityLabel={user ? `Account menu for ${user.name}` : 'Account menu'}
      accessibilityState={{ expanded: open }}
      onPress={() => trigger.current?.measureInWindow((x, y, width, height) => {
        setAnchor({ x, y, width, height }); setOpen(true);
      })}
      style={{ minWidth: 44, minHeight: 44, paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5,
        borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.64)', borderWidth: 1, borderColor: colors.line }}>
      <Icon name="person-circle-outline" size={25} color={colors.ink} />
      <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 13 }}>Account</Text>
    </Pressable>;
  return <>
    {accountTrigger}
    <Popover visible={open} onClose={() => setOpen(false)} anchor={anchor} label="Account menu">
      {!!error && <Text accessibilityRole="alert" style={{ color: colors.ink, padding: space.md }}>{error}</Text>}
      {user ? <>
        <View style={{ padding: space.md, gap: 3 }}>
          <Text style={{ color: colors.ink, fontWeight: '700' }}>{user.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{user.email}</Text>
        </View>
        <MenuItem label="Settings" icon="settings-outline" onPress={() => navigate('/settings')} />
        <MenuItem label="My workspace" icon="grid-outline" onPress={() => navigate('/dashboard')} />
        <MenuItem label="Sign out" icon="log-out-outline" onPress={() => {
          setError(''); void signOut().then(() => { setOpen(false); router.replace('/'); }).catch(e => setError(errorMessage(e)));
        }} />
      </> : <>
        <MenuItem label="Settings" icon="settings-outline" onPress={() => navigate('/settings')} />
        <MenuItem label="Sign in" icon="log-in-outline" onPress={() => navigate('/auth')} />
      </>}
    </Popover>
  </>;
}

function DesktopLink({ href, label, active }: { href: Href; label: string; active: boolean }) {
  const { active: interacting, handlers } = useInteraction();
  return <Link href={href} asChild><Pressable accessibilityRole="link" aria-current={active ? 'page' : undefined} {...handlers}
    style={StyleSheet.flatten({ minHeight: 40, justifyContent: 'center', paddingHorizontal: space.md,
      borderRadius: radius.pill, backgroundColor: active ? colors.primary : interacting ? 'rgba(255,255,255,0.7)' : 'transparent' })}>
    <Text style={{ color: active ? colors.surface : colors.ink, fontSize: 14, fontWeight: active ? '700' : '500' }}>{label}</Text>
  </Pressable></Link>;
}

function PublicMenu() {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const trigger = useRef<View>(null);
  const router = useRouter();
  const menuTrigger = <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel="Browse navigation" accessibilityState={{ expanded: open }}
      onPress={() => trigger.current?.measureInWindow((x, y, width, height) => { setAnchor({ x, y, width, height }); setOpen(true); })}
      style={{ minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1,
        borderColor: colors.line, backgroundColor: 'rgba(255,255,255,0.64)' }}>
      <Icon name="menu" /><Text style={{ color: colors.ink, fontWeight: '600' }}>Menu</Text>
    </Pressable>;
  return <>
    {menuTrigger}
    <Popover visible={open} onClose={() => setOpen(false)} anchor={anchor} label="Browse navigation">
      {[...publicLinks, { href: '/activity' as Href, label: 'Activity' }, { href: '/report' as Href, label: 'Report an animal' }].map(item =>
        <MenuItem key={item.label} label={item.label} onPress={() => { setOpen(false); router.push(item.href); }} />)}
    </Popover>
  </>;
}

export function Header() {
  const { width } = useLayout();
  const path = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const mobile = width < bp.md;
  const topLevel = path === '/' || path === '/pets' || path === '/activity';
  const title = titles[path] || (path.startsWith('/pets/') ? 'Pet profile' : 'PawLink');
  if (Platform.OS !== 'web') return <View style={{ minHeight: 54, backgroundColor: nativeColors.canvas,
    paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <Pressable accessibilityRole="button" accessibilityLabel="Go back"
      onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
      style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="chevron-back" size={23} color={colors.ink} />
    </Pressable>
    <Text numberOfLines={1} style={{ flex: 1, color: colors.ink, fontFamily: 'Inter_800ExtraBold', fontSize: 17 }}>{title}</Text>
  </View>;
  const navStyle = { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const,
    justifyContent: 'center' as const, gap: space.xs, borderRadius: radius.pill, padding: 4,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)',
    boxShadow: '0 5px 18px rgba(17,17,17,0.10)', overflow: 'hidden' as const };
  const navLinks = <>
    {publicLinks.map(item => <DesktopLink key={String(item.href)} {...item} active={path === item.href} />)}
    <DesktopLink href="/activity" label="Activity" active={path === '/activity'} />
  </>;
  return <View style={{ backgroundColor: 'rgba(255,255,255,0.9)', borderBottomWidth: 1, borderBottomColor: colors.line }}>
    {isDemo && <View style={{ backgroundColor: colors.highlight, paddingVertical: 5, paddingHorizontal: space.lg }}>
      <Text style={{ textAlign: 'center', fontSize: 11, fontWeight: '700', color: colors.ink }}>DEMO WORKSPACE · Sample pets and temporary data · No real requests are sent</Text>
    </View>}
    <View style={{ maxWidth: 1160, width: '100%', alignSelf: 'center', minHeight: 64,
      paddingHorizontal: mobile ? space.md : space.xxxl, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {mobile && !topLevel && <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="arrow-back" size={22} />
      </Pressable>}
      <View style={{ flex: mobile ? 1 : undefined, minWidth: 0 }}>
        {mobile && !topLevel ? <Text numberOfLines={1} style={{ color: colors.ink, fontWeight: '700', fontSize: 17 }}>{title}</Text> : <Wordmark size={mobile ? 'sm' : 'md'} />}
      </View>
      {!mobile && width < 1100 && <View style={{ flex: 1, alignItems: 'flex-end' }}><PublicMenu /></View>}
      {width >= 1100 && <BlurView tint="light" intensity={64} role="navigation" aria-label="Public" style={navStyle}>{navLinks}</BlurView>}
      {width >= 1100 && <Button href="/report" variant="secondary" small icon="alert-circle-outline" pill>Report an animal</Button>}
      {user && <Button href="/activity" variant="ghost" icon="notifications-outline" accessibilityLabel="Notifications and activity" small />}
      <AccountActions />
    </View>
  </View>;
}
