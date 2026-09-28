import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import type { Filters } from './types';
import { NativeEmpty, NativePage, NativePetCard, NativeTitle, NativeTopBar, nativeColors } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { Choices, Icon } from '../../components/ui';
import { colors } from '../../lib/theme';

const species = [
  { label: 'All pets', value: '' },
  { label: 'Dogs', value: 'dog' },
  { label: 'Cats', value: 'cat' },
  { label: 'Other', value: 'other' },
];
const moreFilters = [
  { key: 'age', label: 'Age', values: ['baby', 'young', 'adult', 'senior'] },
  { key: 'size', label: 'Size', values: ['small', 'medium', 'large'] },
  { key: 'sex', label: 'Sex', values: ['female', 'male', 'unknown'] },
  { key: 'availability', label: 'Availability', values: ['in_care', 'on_hold'] },
];

export default function NativeCatalogScreen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const router = useRouter();
  const [search, setSearch] = useState(params.search || '');
  const [expanded, setExpanded] = useState(false);
  const filters: Filters = {
    search: params.search || '', species: params.species || '', age: params.age || '',
    size: params.size || '', sex: params.sex || '', availability: params.availability || '',
    page: Math.max(0, Number(params.page) || 0),
  };
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== (params.search || '')) router.setParams({ search, page: '0' });
    }, 350);
    return () => clearTimeout(timer);
  }, [search, params.search, router]);
  useEffect(() => setSearch(params.search || ''), [params.search]);
  const pets = useQuery({ queryKey: ['pets', filters], queryFn: () => api.pets(filters) });
  const total = pets.data?.[0]?.total_count ?? 0;
  const active = Object.values({ ...filters, page: undefined }).filter(Boolean).length > 0;
  const select = (name: string, value: string) => router.setParams({ [name]: value, page: '0' });

  return <NativePage>
    <NativeTopBar />
    <NativeTitle eyebrow="DISCOVER" title="Find a pet" subtitle="Meet the animals in our shelter’s care." />

    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10,
        paddingHorizontal: 15, backgroundColor: '#FFFFFF', borderRadius: 13,
        borderWidth: 1.5, borderColor: colors.ink }}>
        <Icon name="search-outline" size={21} color={nativeColors.secondary} />
        <TextInput accessibilityLabel="Search by name or breed" placeholder="Name or breed"
          placeholderTextColor={nativeColors.secondary} value={search} onChangeText={setSearch}
          returnKeyType="search" style={{ flex: 1, minHeight: 48, color: colors.ink, fontSize: 15,
            fontFamily: 'Inter_400Regular' }} />
        {!!search && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearch('')}>
          <Icon name="close-circle" size={19} color={nativeColors.secondary} />
        </Pressable>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={expanded ? 'Hide filters' : 'More filters'}
        accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
        style={{ width: 52, height: 52, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
          backgroundColor: expanded ? nativeColors.softBlue : '#FFFFFF', borderWidth: 1, borderColor: nativeColors.separator }}>
        <Icon name="options-outline" size={22} color={colors.ink} />
      </Pressable>
    </View>

    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9, alignItems: 'center' }}
      accessibilityRole="radiogroup" accessibilityLabel="Pet species">
      {species.map(option => {
        const selected = filters.species === option.value;
        return <Pressable key={option.value || 'all'} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          onPress={() => select('species', option.value)}
          style={{ minHeight: 42, paddingHorizontal: 17, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
            backgroundColor: selected ? nativeColors.blue : '#FFFFFF', borderWidth: selected ? 0 : 1,
            borderColor: nativeColors.separator }}>
          <Text style={{ color: selected ? '#FFFFFF' : colors.ink, fontSize: 14, fontWeight: selected ? '800' : '600' }}>{option.label}</Text>
        </Pressable>;
      })}
    </ScrollView>

    {expanded && <View style={{ gap: 20, paddingVertical: 6 }}>
      {moreFilters.map(filter => <Choices key={filter.key} label={filter.label}
        value={String(filters[filter.key as keyof Filters] || '')} onChange={value => select(filter.key, value)}
        options={[{ label: 'Any', value: '' }, ...filter.values.map(value => ({
          value, label: value === 'in_care' ? 'Available' : value.replaceAll('_', ' '),
        }))]} />)}
    </View>}

    <View style={{ gap: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 21, fontWeight: '800' }}>Pets to meet</Text>
        {!!active && <Pressable accessibilityRole="button" onPress={() => { setSearch(''); router.replace('/pets'); }}>
          <Text style={{ color: colors.primaryHover, fontSize: 13, fontWeight: '800' }}>Clear filters</Text>
        </Pressable>}
      </View>
      <Text style={{ color: nativeColors.secondary, fontSize: 13 }}>
        {pets.isLoading ? 'Finding pets…' : `${total} ${total === 1 ? 'friend' : 'friends'} in our care`}
      </Text>
      {pets.isLoading ? <ActivityIndicator color={colors.primary} style={{ marginVertical: 35 }} /> :
        pets.error ? <NativeEmpty icon="cloud-offline-outline" title="Couldn’t load pets" body="Check your connection and try again.">
          <Pressable accessibilityRole="button" onPress={() => void pets.refetch()}><Text style={{ color: colors.primaryHover, fontWeight: '800' }}>Try again</Text></Pressable>
        </NativeEmpty> : pets.data?.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 9 }}>
          {pets.data.map(pet => <NativePetCard key={pet.id} pet={pet} wide={pets.data?.length === 1} />)}
        </View> :
          <NativeEmpty title="No pets found" body="Try a different search or clear your filters." />}
    </View>

    {total > 12 && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pressable accessibilityRole="button" disabled={!filters.page}
        onPress={() => router.setParams({ page: String((filters.page ?? 0) - 1) })}
        style={{ minHeight: 44, justifyContent: 'center', opacity: filters.page ? 1 : 0.4 }}>
        <Text style={{ color: colors.primaryHover, fontWeight: '800' }}>Previous</Text>
      </Pressable>
      <Text style={{ color: nativeColors.secondary, fontSize: 13 }}>Page {(filters.page ?? 0) + 1}</Text>
      <Pressable accessibilityRole="button" disabled={((filters.page ?? 0) + 1) * 12 >= total}
        onPress={() => router.setParams({ page: String((filters.page ?? 0) + 1) })}
        style={{ minHeight: 44, justifyContent: 'center', opacity: ((filters.page ?? 0) + 1) * 12 >= total ? 0.4 : 1 }}>
        <Text style={{ color: colors.primaryHover, fontWeight: '800' }}>Next</Text>
      </Pressable>
    </View>}
  </NativePage>;
}
