import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Animated, { FadeInRight, FadeOut } from 'react-native-reanimated';
import { api } from './api';
import { useActivity } from '../activity/useActivity';
import { IconButton, NativeEmpty, NativePage, NativePetCard, NativeSectionTitle, TextAction } from '../../components/NativeUI';
import { NativeText as Text, typeScale } from '../../components/NativeTypography';
import { DogMascot } from '../../components/DogMascot';
import { Shimmer } from '../../components/fx';
import { easeOut, reflow, rise } from '../../components/motion';
import { useTheme } from '../../lib/appearance';
import { HomeShortcuts } from './components/HomeShortcuts';
import { ShelterToday } from './components/ShelterToday';
import { SpeciesChips } from './components/SpeciesChips';
import { ShelterCard } from '../shelters/ShelterCard';
import { AdoptionNextSteps } from '../applications/AdoptionNextSteps';

const GAP = 12;

export default function NativeHomeScreen() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const pets = useQuery({ queryKey: ['pets', 'featured'], queryFn: () => api.pets() });
  // Hidden until shelters load (e.g. before the multi-shelter migration is applied).
  const shelters = useQuery({ queryKey: ['shelters'], queryFn: () => api.shelters() });
  const { user, myNotifications } = useActivity();
  const [category, setCategory] = useState('');
  const firstName = user?.name.trim().split(/\s+/)[0];
  const unread = myNotifications.filter(item => !item.read_at).length;
  const all = pets.data ?? [];
  const total = all[0]?.total_count ?? all.length;
  const inCategory = all.filter(pet => !category || pet.species === category);
  const grid = inCategory.slice(0, 4);
  const recommended = all.filter(pet => !grid.includes(pet)).slice(0, 8);
  // Two columns inside the page's 20pt gutters.
  const cardWidth = Math.floor((width - 40 - GAP) / 2);

  return <NativePage safeTop contentContainerStyle={{ gap: 24 }}>
    {/* Top bar: a greeting (not a control) on the left, tools on the right. */}
    <Animated.View entering={rise(0)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.surface2, alignItems: 'center',
          justifyContent: 'flex-end', overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong }}>
          <DogMascot size={42} />
        </View>
        <View style={{ flexShrink: 1 }}>
          <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '600' }}>{firstName ? 'Welcome back' : 'Welcome'}</Text>
          <Text numberOfLines={1} style={typeScale.headline}>{firstName || 'Guest'}</Text>
        </View>
      </View>
      <IconButton icon="bell" label="Notifications" href="/activity" badge={unread || undefined} />
      <IconButton icon="settings" label="Settings" href="/settings" />
    </Animated.View>

    <AdoptionNextSteps/>
    <Animated.View entering={rise(1)}>
      <HomeShortcuts available={pets.isLoading || pets.error ? null : total} />
    </Animated.View>

    <Animated.View entering={rise(2)}>
      <ShelterToday pets={all} total={total} loading={pets.isLoading} />
    </Animated.View>

    {!!shelters.data?.length && <Animated.View entering={rise(3)} style={{ gap: 14 }}>
      <NativeSectionTitle title="Shelters" href="/shelters" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ gap: GAP, paddingHorizontal: 20, paddingVertical: 6 }}>
        {shelters.data.map((shelter, index) => <Animated.View key={shelter.id}
          entering={FadeInRight.duration(480).delay(140 + Math.min(index, 6) * 70).easing(easeOut)}>
          <ShelterCard shelter={shelter} width={290} />
        </Animated.View>)}
      </ScrollView>
    </Animated.View>}

    <Animated.View entering={rise(3)} style={{ gap: 14 }}>
      <NativeSectionTitle title="Pets" href="/pets" />
      <SpeciesChips value={category} onChange={setCategory} />
      {pets.isLoading ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: GAP }}>
        {[0, 1, 2, 3].map(i => <Shimmer key={i} style={{ width: cardWidth, height: 214, borderRadius: 28 }} />)}
      </View> : pets.error ? <NativeEmpty title="Couldn’t load pets" body="Check your connection.">
        <TextAction label="Try again" onPress={() => void pets.refetch()} />
      </NativeEmpty> : grid.length ?
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: GAP }}>
          {grid.map((pet, index) => <Animated.View key={pet.id} entering={rise(index, { step: 70 })}
            exiting={FadeOut.duration(140)} layout={reflow}>
            <NativePetCard pet={pet} width={cardWidth} />
          </Animated.View>)}
        </View> : <NativeEmpty title="No pets here yet" body="Try another type." />}
    </Animated.View>

    {!!recommended.length && <Animated.View entering={rise(4)} style={{ gap: 14 }}>
      <NativeSectionTitle title="Recommended" href="/pets" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ gap: GAP, paddingHorizontal: 20, paddingBottom: 6 }}>
        {recommended.map((pet, index) => <Animated.View key={pet.id}
          entering={FadeInRight.duration(480).delay(140 + Math.min(index, 6) * 70).easing(easeOut)}>
          <NativePetCard pet={pet} width={168} />
        </Animated.View>)}
      </ScrollView>
    </Animated.View>}
  </NativePage>;
}
