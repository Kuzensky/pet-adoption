import { ActivityIndicator, Pressable, View } from 'react-native';
import { Link } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { useActivity } from '../activity/useActivity';
import { NativeEmpty, NativePage, NativePetRow, NativeSectionTitle, NativeTopBar, nativeColors } from '../../components/NativeUI';
import { DisplayText, NativeText as Text } from '../../components/NativeTypography';
import { DogMascot } from '../../components/DogMascot';
import { Icon } from '../../components/ui';
import { colors } from '../../lib/theme';

export default function NativeHomeScreen() {
  const pets = useQuery({ queryKey: ['pets', 'featured'], queryFn: () => api.pets() });
  const activity = useActivity();
  const activeApplications = activity.myApplications.filter(item =>
    !['placement_completed', 'rejected', 'withdrawn', 'placement_failed'].includes(item.status));
  const unread = activity.myNotifications.filter(item => !item.read_at);

  return <NativePage>
    <NativeTopBar />

    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 200 }}>
      <View style={{ flex: 1, gap: 10, zIndex: 1 }}>
        <Text style={{ color: nativeColors.blue, fontSize: 11, fontWeight: '800', letterSpacing: 1.7 }}>
          {activity.user ? `HELLO, ${activity.user.name.toUpperCase()}` : 'HELLO, FRIEND'}
        </Text>
        <DisplayText accessibilityRole="header" style={{ color: colors.ink, fontSize: 37, lineHeight: 40, letterSpacing: -1.2 }}>
          A new friend{ '\n' }is waiting.
        </DisplayText>
        <Text style={{ color: nativeColors.secondary, fontSize: 14, lineHeight: 20, maxWidth: 200 }}>
          Meet the pets our shelter knows and cares for.
        </Text>
      </View>
      <View style={{ width: 136, height: 178, alignItems: 'center', justifyContent: 'center', marginRight: -9 }}>
        <View style={{ position: 'absolute', width: 125, height: 125, borderRadius: 63,
          backgroundColor: nativeColors.yellow, top: 16, right: 0 }} />
        <DogMascot size={165} />
      </View>
    </View>

    <Link href="/pets" asChild><Pressable accessibilityRole="link" accessibilityLabel="Search pets"
      style={{ minHeight: 54, borderRadius: 13, backgroundColor: '#FFFFFF', flexDirection: 'row',
        alignItems: 'center', paddingHorizontal: 16, gap: 11, borderWidth: 1.5, borderColor: colors.ink }}>
      <Icon name="search-outline" size={21} color={nativeColors.secondary} />
      <Text style={{ color: nativeColors.secondary, fontSize: 15, flex: 1 }}>Search pets by name or breed</Text>
      <Icon name="arrow-forward" size={19} color={nativeColors.blue} />
    </Pressable></Link>

    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Link href="/pets" asChild><Pressable accessibilityRole="link" style={{ flex: 1, minHeight: 52,
        borderRadius: 13, backgroundColor: nativeColors.blue, paddingHorizontal: 16,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>Meet the pets</Text>
        <Icon name="arrow-forward" size={18} color="#FFFFFF" />
      </Pressable></Link>
      <Link href="/report" asChild><Pressable accessibilityRole="link" accessibilityLabel="Report an animal"
        style={{ width: 52, height: 52, borderRadius: 13, backgroundColor: nativeColors.softYellow,
          alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="alert-circle-outline" size={22} color={nativeColors.red} />
      </Pressable></Link>
    </View>

    {activity.user && <View style={{ gap: 12 }}>
      <NativeSectionTitle title="Your journey" href="/activity" action="Open Activity" />
      <View style={{ flexDirection: 'row', paddingVertical: 16, borderTopWidth: 1, borderBottomWidth: 1,
        borderColor: nativeColors.separator }}>
        {[
          { count: activeApplications.length, label: 'Applications' },
          { count: activity.myReports.length, label: 'Reports' },
          { count: unread.length, label: 'Updates' },
        ].map((item, index) => <View key={item.label} style={{ flex: 1, alignItems: 'center', gap: 4,
          borderLeftWidth: index ? 1 : 0, borderLeftColor: nativeColors.separator }}>
          <Text style={{ color: colors.ink, fontSize: 22, fontWeight: '900' }}>{item.count}</Text>
          <Text style={{ color: nativeColors.secondary, fontSize: 11, fontWeight: '600' }}>{item.label}</Text>
        </View>)}
      </View>
    </View>}

    <View style={{ gap: 8 }}>
      <NativeSectionTitle title="Meet the pets" href="/pets" />
      {pets.isLoading ? <ActivityIndicator color={colors.primary} style={{ marginVertical: 28 }} /> :
        pets.error ? <NativeEmpty icon="cloud-offline-outline" title="Pets are unavailable" body="Check your connection and try again.">
          <Pressable accessibilityRole="button" onPress={() => void pets.refetch()}><Text style={{ color: colors.primaryHover, fontWeight: '800' }}>Try again</Text></Pressable>
        </NativeEmpty> : pets.data?.length ? pets.data.slice(0, 3).map(pet => <NativePetRow key={pet.id} pet={pet} />) :
          <NativeEmpty title="New friends are on the way" body="Approved pet profiles will appear here when they are ready." />}
    </View>

    {!activity.user && <Link href="/auth" asChild><Pressable accessibilityRole="link"
      style={{ borderTopWidth: 1, borderColor: nativeColors.separator, paddingVertical: 17,
        flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Icon name="heart-outline" size={23} color={nativeColors.red} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ color: colors.ink, fontWeight: '800', fontSize: 15 }}>Keep your journey together</Text>
        <Text style={{ color: nativeColors.secondary, fontSize: 12 }}>Sign in to follow applications and updates.</Text>
      </View>
      <Icon name="chevron-forward" size={18} color={nativeColors.secondary} />
    </Pressable></Link>}
  </NativePage>;
}
