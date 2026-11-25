import { View } from 'react-native';
import { Link } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Feather from '@expo/vector-icons/Feather';
import Animated from 'react-native-reanimated';
import { api } from './api';
import { demoPets } from './demo';
import { suggestionReason } from './recommendations';
import { useActivity } from '../activity/useActivity';
import { usePersonalProfile } from '../onboarding/usePersonalProfile';
import { NativePage } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { PawLinkMark } from '../../components/PawLinkMark';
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
  // Archie is always the featured pet, for demos; live data is used when it has him.
  const featured = all.find(pet => pet.name.toLowerCase() === 'archie') ?? demoPets.find(pet => pet.id === 'archie') ?? top?.pet ?? all[0];
  const reason = top?.matches.length && top.pet.id === featured?.id ? suggestionReason(top) : undefined;
  const firstName = user?.name.trim().split(/\s+/)[0];
  const unread = myNotifications.filter(item => !item.read_at).length;
  const status = !user ? 'Browsing' : user.isGuest ? 'Guest profile' : 'Signed in';

  return <NativePage safeTop background="#FBFBFC" contentContainerStyle={{ gap: 28 }}>
    {/* Header: who you are (opens Profile) and a chip for updates. */}
    <Animated.View entering={rise(0)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Link href="/profile" asChild>
        <PressScale accessibilityRole="link" accessibilityLabel={`${firstName || 'Guest'}, open profile`} scaleTo={0.97}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c.surface, alignItems: 'center',
            justifyContent: 'center', overflow: 'hidden' }}>
            <PawLinkMark size={36} />
          </View>
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Text numberOfLines={1} style={{ fontSize: 18, lineHeight: 23, fontWeight: '600' }}>{firstName || 'Guest'}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Feather name={user && !user.isGuest ? 'check-circle' : 'user'} size={12} color={c.ink3} />
              <Text style={{ color: c.ink3, fontSize: 12, fontWeight: '600' }}>{status}</Text>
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
          <Text style={{ fontSize: 15, fontWeight: '500' }}>{unread || 'All read'}</Text>
        </PressScale>
      </Link>
    </Animated.View>

    <Animated.View entering={rise(1)}>
      <HomeHero pet={featured} reason={reason} loading={pets.isLoading && !featured} />
    </Animated.View>

    <Animated.View entering={rise(2)}>
      <QuickActions />
    </Animated.View>

    <Animated.View entering={rise(3)}>
      <PetGallery pets={all} loading={pets.isLoading} failed={!!pets.error} onRetry={() => void pets.refetch()} />
    </Animated.View>

    <AdoptionNextSteps />
  </NativePage>;
}
