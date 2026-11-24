import { View } from 'react-native';
import { Link } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Feather from '@expo/vector-icons/Feather';
import Animated from 'react-native-reanimated';
import { api } from './api';
import { suggestionReason } from './recommendations';
import { useActivity } from '../activity/useActivity';
import { usePersonalProfile } from '../onboarding/usePersonalProfile';
import { NativePage, TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { DogMascot } from '../../components/DogMascot';
import { PressScale, rise } from '../../components/motion';
import { useTheme } from '../../lib/appearance';
import { AdoptionNextSteps } from '../applications/AdoptionNextSteps';
import { HomeHero } from './components/HomeHero';
import { QuickActions } from './components/QuickActions';
import { PetGallery } from './components/PetGallery';

export default function NativeHomeScreen() {
  const { c } = useTheme();
  const pets = useQuery({ queryKey: ['pets', 'featured'], queryFn: () => api.pets() });
  const { user, myNotifications } = useActivity();
  const profile = usePersonalProfile();
  const preferences = profile.data;
  // Same key as the suggestions list elsewhere, so the cache is shared.
  const suggestions = useQuery({ queryKey: ['pet-suggestions', profile.workspaceKey, preferences?.species, preferences?.pet_ages, preferences?.pet_sizes],
    enabled: !!preferences?.completed_at, queryFn: () => api.suggestions(preferences!) });
  const top = suggestions.data?.[0];
  const all = pets.data ?? [];
  const featured = top?.pet ?? all[0];
  const reason = top?.matches.length ? suggestionReason(top) : undefined;
  const firstName = user?.name.trim().split(/\s+/)[0];
  const unread = myNotifications.filter(item => !item.read_at).length;
  const status = !user ? 'BROWSING' : user.isGuest ? 'GUEST PROFILE' : 'SIGNED IN';

  return <NativePage safeTop contentContainerStyle={{ gap: 26 }}>
    {/* Header: who you are (opens Profile) and a chip for updates. */}
    <Animated.View entering={rise(0)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Link href="/profile" asChild>
        <PressScale accessibilityRole="link" accessibilityLabel={`${firstName || 'Guest'}, open profile`} scaleTo={0.97}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 50, height: 50, borderRadius: 17, backgroundColor: c.surface2, alignItems: 'center',
            justifyContent: 'flex-end', overflow: 'hidden' }}>
            <DogMascot size={46} />
          </View>
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Text numberOfLines={1} style={{ fontSize: 21, lineHeight: 26, fontWeight: '800' }}>{firstName || 'Guest'}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Feather name={user && !user.isGuest ? 'check-circle' : 'user'} size={12} color={c.ink3} />
              <Text style={{ color: c.ink3, fontSize: 11, fontWeight: '700', letterSpacing: 1.1 }}>{status}</Text>
            </View>
          </View>
        </PressScale>
      </Link>
      <Link href="/activity" asChild>
        <PressScale accessibilityRole="link" accessibilityLabel={unread ? `${unread} new updates` : 'Updates'} haptic="soft"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 6, paddingRight: 16, borderRadius: 999,
            backgroundColor: c.surface, boxShadow: c.raised }}>
          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="bell" size={17} color={c.ink} />
            {unread > 0 && <View style={{ position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4,
              backgroundColor: c.accent, borderWidth: 1.5, borderColor: c.surface2 }} />}
          </View>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>{unread || 'All read'}</Text>
        </PressScale>
      </Link>
    </Animated.View>

    <Animated.View entering={rise(1)} style={{ gap: 10 }}>
      <HomeHero pet={featured} reason={reason} loading={pets.isLoading && !featured} />
      {!!reason && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 6 }}>
        <Text style={{ flex: 1, color: c.ink3, fontSize: 12, lineHeight: 17 }}>Preferences guide suggestions; the shelter reviews every application.</Text>
        <TextAction label="Edit" href={{ pathname: '/profile-setup', params: { edit: '1' } }} />
      </View>}
    </Animated.View>

    <AdoptionNextSteps />

    <Animated.View entering={rise(2)}>
      <QuickActions />
    </Animated.View>

    <Animated.View entering={rise(3)}>
      <PetGallery pets={all} loading={pets.isLoading} failed={!!pets.error} onRetry={() => void pets.refetch()} />
    </Animated.View>
  </NativePage>;
}
