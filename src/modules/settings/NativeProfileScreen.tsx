import { Pressable, View } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '../auth/provider';
import { NativePage, NativeSectionTitle, nativeColors } from '../../components/NativeUI';
import { DisplayText, NativeText as Text } from '../../components/NativeTypography';
import { Icon } from '../../components/ui';
import { colors } from '../../lib/theme';

export default function NativeProfileScreen() {
  const { user } = useAuth();
  const initials = user?.name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <NativePage>
    <View style={{ gap: 8 }}>
      <Text style={{ color: nativeColors.blue, fontSize: 11, fontWeight: '800', letterSpacing: 1.7 }}>YOUR PAWLINK</Text>
      <DisplayText accessibilityRole="header" style={{ color: colors.ink, fontSize: 37, lineHeight: 40 }}>Your corner.</DisplayText>
    </View>

    <View style={{ alignItems: 'center', gap: 13, paddingVertical: 14 }}>
      <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: nativeColors.blue,
        alignItems: 'center', justifyContent: 'center' }}>
        {initials ? <Text style={{ color: '#FFFFFF', fontSize: 39, fontWeight: '700' }}>{initials}</Text> :
          <Icon name="person-outline" size={51} color="#FFFFFF" />}
        <View style={{ width: 25, height: 25, borderRadius: 13, backgroundColor: nativeColors.yellow,
          position: 'absolute', bottom: 1, right: 3, borderWidth: 3, borderColor: '#FFFFFF' }} />
      </View>
      <Text style={{ color: nativeColors.secondary, fontSize: 12 }}>Profile photo placeholder</Text>
      <DisplayText style={{ color: colors.ink, fontSize: 25, textAlign: 'center' }}>{user?.name || 'Hello, friend'}</DisplayText>
      {!!user?.email && <Text style={{ color: nativeColors.secondary, fontSize: 14 }}>{user.email}</Text>}
    </View>

    {user ? <View style={{ gap: 8 }}>
      <NativeSectionTitle title="Your account" />
      <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: nativeColors.separator, paddingVertical: 16, gap: 8 }}>
        <Text style={{ color: nativeColors.secondary, fontSize: 12 }}>Approved access</Text>
        <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '600', textTransform: 'capitalize' }}>
          {user.roles.join(' · ') || 'Adopter'}
        </Text>
      </View>
    </View> : <Link href="/auth" asChild><Pressable accessibilityRole="link"
      style={{ minHeight: 54, borderRadius: 14, backgroundColor: nativeColors.blue,
        alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Sign in to PawLink</Text>
    </Pressable></Link>}

    <View style={{ gap: 8 }}>
      <NativeSectionTitle title="Go to" />
      {[
        { href: '/activity' as const, label: 'Your activity', icon: 'time-outline' as const },
        { href: '/settings' as const, label: 'Settings', icon: 'settings-outline' as const },
      ].map(item => <Link key={item.href} href={item.href} asChild><Pressable accessibilityRole="link"
        style={{ minHeight: 60, borderBottomWidth: 1, borderBottomColor: nativeColors.separator,
          flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Icon name={item.icon} size={22} color={nativeColors.blue} />
        <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '600', flex: 1 }}>{item.label}</Text>
        <Icon name="chevron-forward" size={19} color={nativeColors.secondary} />
      </Pressable></Link>)}
    </View>
  </NativePage>;
}
