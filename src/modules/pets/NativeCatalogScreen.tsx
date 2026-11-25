import { useEffect, useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated, { FadeOut } from 'react-native-reanimated';
import { api } from './api';
import type { Filters } from './types';
import { NativeEmpty, NativePage, NativePetCard, PillButton, TextAction } from '../../components/NativeUI';
import { DisplayText, NativeText as Text, typeScale } from '../../components/NativeTypography';
import { Shimmer, StatNumber } from '../../components/fx';
import { reflow, rise } from '../../components/motion';
import { useTheme } from '../../lib/appearance';
import { FilterPanel, FiltersButton, type FilterGroup } from './components/CatalogControls';
import { SpeciesChips } from './components/SpeciesChips';

const moreFilters: FilterGroup[] = [
  { key: 'age', label: 'Age', values: ['baby', 'young', 'adult', 'senior'] },
  { key: 'size', label: 'Size', values: ['small', 'medium', 'large'] },
  { key: 'sex', label: 'Sex', values: ['female', 'male', 'unknown'] },
  { key: 'availability', label: 'Availability', values: ['in_care', 'on_hold'] },
];
const GAP = 12;

export default function NativeCatalogScreen() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<Record<string, string>>();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  // The native search field (in the tab bar on iOS 26) writes the `search` parameter after a short pause.
  const [query, setQuery] = useState(params.search || '');
  const written = useRef<string | null>(null);
  useEffect(() => {
    if ((params.search || '') !== written.current) setQuery(params.search || '');
  }, [params.search]);
  useEffect(() => {
    if (query === (params.search || '')) return;
    const timer = setTimeout(() => { written.current = query; router.setParams({ search: query, page: '0' }); }, 300);
    return () => clearTimeout(timer);
  }, [query, params.search, router]);
  const filters: Filters = {
    search: params.search || '', species: params.species || '', age: params.age || '',
    size: params.size || '', sex: params.sex || '', availability: params.availability || '',
    page: Math.max(0, Number(params.page) || 0),
  };
  const pets = useQuery({ queryKey: ['pets', filters], queryFn: () => api.pets(filters) });
  const total = pets.data?.[0]?.total_count ?? 0;
  const active = Object.values({ ...filters, page: undefined }).filter(Boolean).length > 0;
  const moreActive = moreFilters.filter(filter => !!filters[filter.key as keyof Filters]).length;
  const select = (name: string, value: string) => router.setParams({ [name]: value, page: '0' });
  const page = filters.page ?? 0;
  const lastPage = (page + 1) * 12 >= total;
  const cardWidth = Math.floor((width - 40 - GAP) / 2);
  const single = pets.data?.length === 1;

  return <NativePage header contentContainerStyle={{ gap: 20 }}>
    <Stack.Screen options={{ title: 'Pets', headerLargeTitle: true, headerTransparent: true, headerShadowVisible: false,
      headerSearchBarOptions: { placeholder: 'Search pets or breeds', onChangeText: event => setQuery(event.nativeEvent.text),
        onCancelButtonPress: () => setQuery('') } }} />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Text style={{ color: c.ink2, fontSize: 13 }}>{pets.isLoading || pets.error ? ' ' : `${total} ${total === 1 ? 'pet' : 'pets'}`}</Text>
      <FiltersButton expanded={expanded} active={moreActive} onPress={() => setExpanded(!expanded)} />
    </View>

    {!!filters.search && <Text style={{ color: c.ink2, fontSize: 13 }}>Results for “{filters.search}”</Text>}

    <Animated.View entering={rise(2)}>
      <SpeciesChips value={filters.species || ''} onChange={value => select('species', value)} />
    </Animated.View>

    {expanded && <FilterPanel groups={moreFilters} onSelect={select}
      values={Object.fromEntries(moreFilters.map(filter => [filter.key, String(filters[filter.key as keyof Filters] || '')]))} />}

    <Animated.View entering={rise(3)} layout={reflow} style={{ gap: 12 }}>
      {active && !pets.isLoading && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <Text style={{ color: c.ink2, fontSize: 13, fontWeight: '600' }}>{total} {total === 1 ? 'match' : 'matches'}</Text>
        <TextAction label="Clear filters" onPress={() => router.replace('/pets')} />
      </View>}
      {pets.isLoading ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: GAP }}>
        {[0, 1, 2, 3].map(i => <Shimmer key={i} style={{ width: cardWidth, height: 214, borderRadius: 28 }} />)}
      </View> : pets.error ? <NativeEmpty title="Couldn’t load pets" body="Check your connection.">
        <TextAction label="Try again" onPress={() => void pets.refetch()} />
      </NativeEmpty> : pets.data?.length ?
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: GAP }}>
          {pets.data.map((pet, index) => <Animated.View key={pet.id} entering={rise(index, { step: 60 })}
            exiting={FadeOut.duration(140)} layout={reflow} style={single ? { width: '100%' } : undefined}>
            {single ? <NativePetCard pet={pet} wide /> : <NativePetCard pet={pet} width={cardWidth} />}
          </Animated.View>)}
        </View> : <NativeEmpty title="No pets found" body="Try another search." />}
    </Animated.View>

    {total > 12 && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ minWidth: 120 }}>
        {page > 0 && <PillButton compact tone="secondary" icon="chevron-left" label="Previous"
          onPress={() => router.setParams({ page: String(page - 1) })} />}
      </View>
      <StatNumber value={page + 1} size={15} accessibilityLabel={`Page ${page + 1}`} />
      <View style={{ minWidth: 120 }}>
        {!lastPage && <PillButton compact tone="secondary" label="Next"
          onPress={() => router.setParams({ page: String(page + 1) })} />}
      </View>
    </View>}
  </NativePage>;
}
