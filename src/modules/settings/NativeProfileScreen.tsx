import { StyleSheet, View } from 'react-native';
import { Link } from 'expo-router';
import Animated from 'react-native-reanimated';
import Feather from '@expo/vector-icons/Feather';
import { useAuth } from '../auth/provider';
import { useActivity } from '../activity/useActivity';
import { NativePage, PillButton, Surface } from '../../components/NativeUI';
import { DisplayText, NativeText as Text } from '../../components/NativeTypography';
import { DogMascot } from '../../components/DogMascot';
import { PressScale, rise } from '../../components/motion';
import { Shimmer, StatNumber } from '../../components/fx';
import { useTheme } from '../../lib/appearance';
import { StepGroup, type Step } from '../applications/AdoptionNextSteps';

const AVATAR = 96;

export default function NativeProfileScreen() {
  const { user } = useAuth();
  const { c } = useTheme();
  const { myNotifications, myApplications, myReports, applications, rescues, notifications } = useActivity();
  const unread = myNotifications.filter(item => !item.read_at).length;
  const loading = !!user && (applications.isLoading || rescues.isLoading || notifications.isLoading);
  const stats = [
    { label: 'Applications', value: myApplications.length },
    { label: 'Reports', value: myReports.length },
    { label: 'Unread', value: unread },
  ];
  const roles = user?.roles.map(role => role[0].toUpperCase() + role.slice(1)).join(' · ');

  // Everything else is one grouped list, like iOS Settings.
  const rows: Step[] = [
    ...(user ? [{ key: 'saved', title: 'Saved pets', detail: 'Pets you’re keeping an eye on', icon: 'heart' as const, href: '/saved-pets' as const }] : []),
    { key: 'activity', title: 'Activity', detail: 'Updates from shelters', icon: 'bell', href: '/activity',
      ...(unread ? { tag: `${unread} new`, tone: 'softBlue' as const } : {}) },
    ...(user ? [{ key: 'info', title: 'Your details', detail: 'Home, preferences and contact', icon: 'user' as const,
      href: { pathname: '/profile-setup' as const, params: { edit: '1' } } }] : []),
    ...(user && !user.isGuest ? [{ key: 'login', title: 'Login and recovery', detail: user.email ?? 'Email and password', icon: 'lock' as const, href: '/save-account' as const }] : []),
    { key: 'settings', title: 'Settings', detail: 'Appearance, notifications and privacy', icon: 'settings', href: '/settings' },
  ];

  return <NativePage safeTop contentContainerStyle={{ gap: 22 }}>
    {/* Who you are: avatar, name, and your roles in one quiet line. */}
    <Animated.View entering={rise(0)} style={{ alignItems: 'center', gap: 6, paddingTop: 12 }}>
      <View style={{ width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, backgroundColor: c.surface2, overflow: 'hidden',
        alignItems: 'center', justifyContent: 'flex-end', borderWidth: 3, borderColor: c.surface, boxShadow: c.raised }}>
        <DogMascot size={82} />
      </View>
      <DisplayText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}
        style={{ fontSize: 24, lineHeight: 30, fontWeight: '700', textAlign: 'center', marginTop: 6 }}>
        {user?.name || 'Guest'}
      </DisplayText>
      {!!user && <Text style={{ color: c.ink3, fontSize: 14 }}>
        {[user.isGuest ? 'Guest' : user.email, roles].filter(Boolean).join(' · ')}
      </Text>}
    </Animated.View>

    {!user && <Animated.View entering={rise(1)}><PillButton tone="primary" label="Sign in" href="/auth" /></Animated.View>}

    {/* Guests are one tap from keeping their profile. */}
    {user?.isGuest && <Animated.View entering={rise(1)}>
      <Link href="/save-account" asChild>
        <PressScale accessibilityRole="link" accessibilityLabel="Save your account" haptic="soft" scaleTo={0.98}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 24, backgroundColor: c.accent }}>
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="shield" size={19} color={c.accentInk} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: c.accentInk, fontSize: 15, fontWeight: '700' }}>Save your account</Text>
            <Text style={{ color: c.accentInk, opacity: 0.8, fontSize: 13 }}>Keep your applications on any device</Text>
          </View>
          <Feather name="chevron-right" size={18} color={c.accentInk} />
        </PressScale>
      </Link>
    </Animated.View>}

    {!!user && <Animated.View entering={rise(2)}>
      <Surface style={{ flexDirection: 'row', paddingVertical: 16, paddingHorizontal: 6 }}>
        {stats.map((stat, i) => <View key={stat.label} accessible accessibilityLabel={`${stat.value} ${stat.label}`}
          style={{ flex: 1, alignItems: 'center', gap: 2, borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.line }}>
          {loading ? <Shimmer style={{ width: 40, height: 30, borderRadius: 10 }} />
            : <StatNumber value={stat.value} size={22} delay={160 + i * 90} />}
          <Text style={{ color: c.ink3, fontSize: 12 }}>{stat.label}</Text>
        </View>)}
      </Surface>
    </Animated.View>}

    <Animated.View entering={rise(3)}><StepGroup steps={rows} /></Animated.View>
  </NativePage>;
}
