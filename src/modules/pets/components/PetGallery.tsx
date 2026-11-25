import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { NativeEmpty, NativePetTile, TextAction } from '../../../components/NativeUI';
import { NativeText as Text } from '../../../components/NativeTypography';
import { PressScale, reflow, rise } from '../../../components/motion';
import { Shimmer } from '../../../components/fx';
import { useTheme } from '../../../lib/appearance';
import type { Pet } from '../types';
import { HomeSectionHeader } from './HomeSection';
import { speciesOptions } from './SpeciesChips';

const GAP = 12;

/** Segmented species filter: a white capsule with the chosen option filled. */
function Segments({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { c } = useTheme();
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', padding: 5, borderRadius: 999,
    backgroundColor: c.surface, boxShadow: c.raised }}>
    {speciesOptions.map(option => {
      const selected = option.value === value;
      return <PressScale key={option.value} accessibilityRole="tab" accessibilityState={{ selected }} haptic="tap"
        onPress={() => onChange(option.value)}
        style={{ flex: 1, minHeight: 42, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
          backgroundColor: selected ? c.inverse : 'transparent' }}>
        <Text style={{ fontSize: 14, fontWeight: selected ? '700' : '500', color: selected ? c.onInverse : c.ink }}>
          {option.value ? option.label : 'See all'}
        </Text>
      </PressScale>;
    })}
  </View>;
}

/** Home's pet grid: a species filter over photo tiles, with "See all" for the full catalogue. */
export function PetGallery({ pets, loading, failed, onRetry }: {
  pets: Pet[]; loading: boolean; failed: boolean; onRetry: () => void;
}) {
  const { width } = useWindowDimensions();
  const [species, setSpecies] = useState('');
  const shown = pets.filter(pet => !species || pet.species === species).slice(0, 4);
  const tileWidth = Math.floor((width - 40 - GAP) / 2);
  return <View style={{ gap: 14 }}>
    <HomeSectionHeader title="Pets to meet" action="See all" href="/pets" />
    <Segments value={species} onChange={setSpecies} />
    {loading ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: GAP }}>
      {[0, 1, 2, 3].map(i => <Shimmer key={i} style={{ width: tileWidth, height: 230, borderRadius: 28 }} />)}
    </View> : failed ? <NativeEmpty title="Couldn’t load pets" body="Check your connection.">
      <TextAction label="Try again" onPress={onRetry} />
    </NativeEmpty> : shown.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: GAP }}>
      {shown.map((pet, index) => <Animated.View key={pet.id} entering={rise(index, { step: 70 })}
        exiting={FadeOut.duration(140)} layout={reflow}>
        <NativePetTile pet={pet} width={tileWidth} />
      </Animated.View>)}
    </View> : <NativeEmpty title="No pets here yet" body="Try another type." />}
  </View>;
}
