import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useAuth } from '../auth/provider';
import { useActivity } from '../activity/useActivity';
import { NativePage, NativeTitle, PillButton, Surface, Tile } from '../../components/NativeUI';
import { DisplayText, NativeText as Text, typeScale } from '../../components/NativeTypography';
import { DogMascot } from '../../components/DogMascot';
import { rise } from '../../components/motion';
import { Glow, Shimmer, StatNumber } from '../../components/fx';
import { useTheme } from '../../lib/appearance';

const AVATAR = 132;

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

  return <NativePage safeTop>
    <Animated.View entering={rise(0)}><NativeTitle title="Profile" /></Animated.View>

    <Animated.View entering={rise(1)} style={{ alignItems: 'center', gap: 4 }}>
      <View style={{ width: 260, height: 176, alignItems: 'center', justifyContent: 'center' }}>
        <Glow pulse radius={34} style={{ borderRadius: AVATAR / 2 }}>
          <View style={{ width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, padding: 5, borderWidth: 1.5,
            borderColor: c.accent, backgroundColor: c.bg }}>
            <View style={{ flex: 1, borderRadius: AVATAR / 2, backgroundColor: c.surface2, alignItems: 'center',
              justifyContent: 'flex-end', overflow: 'hidden' }}>
              <DogMascot size={112} />
            </View>
          </View>
        </Glow>
      </View>
      <DisplayText numberOfLines={1} adjustsFontSizeToFit style={[typeScale.title, { textAlign: 'center' }]}>
        {user?.name || 'Guest'}
      </DisplayText>
      {!!user?.email && <Text style={{ color: c.ink2, fontSize: 14 }}>{user.email}</Text>}
      {user?.isGuest&&<Text style={{color:c.ink2,fontSize:14}}>Guest profile</Text>}
    </Animated.View>

    {!user && <Animated.View entering={rise(2)}><PillButton tone="primary" label="Sign in" href="/auth" /></Animated.View>}

    {!!user && <Animated.View entering={rise(2)}>
      <Surface style={{ flexDirection: 'row', paddingVertical: 20, paddingHorizontal: 6 }}>
        {stats.map((stat, i) => <View key={stat.label} accessible accessibilityLabel={`${stat.value} ${stat.label}`}
          style={{ flex: 1, alignItems: 'center', gap: 4, borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: c.line }}>
          {loading ? <Shimmer style={{ width: 46, height: 36, borderRadius: 10 }} />
            : <StatNumber value={stat.value} size={26} glow={stat.label === 'Unread' && stat.value > 0} delay={160 + i * 90} />}
          <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '600' }}>{stat.label}</Text>
        </View>)}
      </Surface>
    </Animated.View>}

    <View style={{ gap: 10 }}>
      {!!user&&<Tile title="Saved pets" href="/saved-pets"/>}
      {!!user&&<Tile title={user.isGuest?'Save my account':'Login and recovery'} href="/save-account"/>}
      <Animated.View entering={rise(3)}>
        <Tile title="Activity" value={unread ? `${unread} new` : undefined} href="/activity" />
      </Animated.View>
      <Animated.View entering={rise(4)}><Tile title="Settings" href="/settings" /></Animated.View>
      {!!user && <Tile title="Your information and preferences" href={{ pathname: '/profile-setup', params: { edit: '1' } }} />}
      {!!user && <Animated.View entering={rise(5)}><Tile title="Access" value={roles} /></Animated.View>}
    </View>
  </NativePage>;
}
