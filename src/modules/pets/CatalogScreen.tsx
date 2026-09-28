import { useEffect, useState } from 'react';
import { Platform, View, Text, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import {
  Page,
  TitleBlock,
  Card,
  Field,
  Choices,
  Button,
  Body,
  Loading,
  ErrorState,
  Empty,
  styles,
} from '../../components/ui';
import { PetCard } from '../../components/PetCard';
import { bp, colors, radius, space, useLayout } from '../../lib/theme';
import type { Filters } from './types';
import NativeCatalogScreen from './NativeCatalogScreen';

const moreFilters = [
  { key: 'age', label: 'Age', values: ['baby', 'young', 'adult', 'senior'] },
  { key: 'size', label: 'Size', values: ['small', 'medium', 'large'] },
  { key: 'sex', label: 'Sex', values: ['female', 'male', 'unknown'] },
  { key: 'availability', label: 'Availability', values: ['in_care', 'on_hold'] },
];

export default function CatalogScreen() {
  if (Platform.OS !== 'web') return <NativeCatalogScreen />;
  return <WebCatalogScreen />;
}

function WebCatalogScreen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const router = useRouter();
  const { width } = useLayout();
  const columns = width >= 950 ? 3 : width >= bp.sm ? 2 : 1;
  const [search, setSearch] = useState(params.search || '');
  const [expanded, setExpanded] = useState(false);
  const filters: Filters = {
    search: params.search || '',
    species: params.species || '',
    age: params.age || '',
    size: params.size || '',
    sex: params.sex || '',
    availability: params.availability || '',
    page: Math.max(0, Number(params.page) || 0),
  };
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== (params.search || '')) router.setParams({ search, page: '0' });
    }, 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => {
    setSearch(params.search || '');
  }, [params.search]);
  const pets = useQuery({ queryKey: ['pets', filters], queryFn: () => api.pets(filters) });
  const total = pets.data?.[0]?.total_count ?? 0;
  const active = Object.values({ ...filters, page: undefined }).filter(Boolean).length > 0;
  const select = (name: string, value: string) => router.setParams({ [name]: value, page: '0' });
  // Percentage widths leave the gap unaccounted for; a flex basis keeps the
  // columns even at every width.
  const cardWidth = `${100 / columns}%` as const;
  return (
    <Page>
      <TitleBlock
        eyebrow="FIND YOUR KIND OF COMPANION"
        title="Some things just click."
        subtitle="A wagging tail. A gentle purr. Explore their stories and find a friend whose needs fit your life."
      />
      <Card style={{ gap: space.lg }}>
        <View
          style={{
            flexDirection: width >= 700 ? 'row' : 'column',
            gap: space.lg,
            alignItems: width >= 700 ? 'flex-end' : 'stretch',
          }}
        >
          <View style={{ flex: 1 }}>
            <Field
              label="Search pets"
              value={search}
              onChangeText={setSearch}
              placeholder="Search by name or breed"
            />
          </View>
          <View style={{ alignItems: 'flex-start' }}>
            <Button
              variant="secondary"
              icon="options-outline"
              onPress={() => setExpanded(!expanded)}
            >
              {expanded ? 'Fewer filters' : 'More filters'}
            </Button>
          </View>
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Pet species" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {[
            { label: 'All pets', value: '' }, { label: 'Dogs', value: 'dog' },
            { label: 'Cats', value: 'cat' }, { label: 'Other pets', value: 'other' },
          ].map(option => {
            const selected = filters.species === option.value;
            return <Pressable key={option.label} accessibilityRole="radio" accessibilityState={{ checked: selected }}
              onPress={() => select('species', option.value)} style={{ minHeight: 44, paddingHorizontal: space.lg,
                alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.pill,
                borderColor: selected ? colors.ink : colors.line,
                backgroundColor: selected ? colors.highlight : colors.surface }}>
              <Text style={{ color: colors.ink, fontWeight: selected ? '700' : '500' }}>{option.label}</Text>
            </Pressable>;
          })}
        </View>
        {!!expanded && (
          <View
            style={{
              gap: space.lg,
              padding: space.lg,
              backgroundColor: colors.surfaceAlt,
              borderWidth: 1,
              borderColor: colors.line,
              borderRadius: radius.md,
            }}
          >
            {moreFilters.map((f) => (
              <Choices
                key={f.key}
                label={f.label}
                value={String(filters[f.key as keyof Filters] || '')}
                onChange={(v) => select(f.key, v)}
                options={[
                  { label: 'Any', value: '' },
                  ...f.values.map((v) => ({
                    value: v,
                    label: v === 'in_care' ? 'Available' : v.replaceAll('_', ' '),
                  })),
                ]}
              />
            ))}
          </View>
        )}
        <View
          style={[
            styles.row,
            {
              justifyContent: 'space-between',
              paddingTop: space.md,
              borderTopWidth: 1,
              borderTopColor: colors.line,
            },
          ]}
        >
          <Body style={{ fontSize: 14 }}>
            {pets.isLoading
              ? 'Finding your friends…'
              : `${total} ${total === 1 ? 'companion' : 'companions'} to get to know`}
          </Body>
          {!!active && (
            <Button
              variant="ghost"
              small
              icon="close"
              onPress={() => {
                setSearch('');
                router.replace('/pets');
              }}
            >
              Clear filters
            </Button>
          )}
        </View>
      </Card>
      {pets.isLoading ? (
        <Loading />
      ) : pets.error ? (
        <ErrorState error={pets.error} retry={() => pets.refetch()} />
      ) : !pets.data?.length ? (
        <Empty
          title="No little faces here just yet"
          body="Try a different search or clear your filters. New approved pets will appear here as they become ready."
        />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -space.md / 2 }}>
          {pets.data.map((p) => (
            <View key={p.id} style={{ width: cardWidth, padding: space.md / 2 }}>
              <PetCard pet={p} />
            </View>
          ))}
        </View>
      )}
      {total > 12 && (
        <View style={[styles.row, { justifyContent: 'center', gap: space.lg }]}>
          <Button
            variant="secondary"
            icon="chevron-back"
            disabled={!filters.page}
            onPress={() => router.setParams({ page: String((filters.page ?? 0) - 1) })}
          >
            Previous
          </Button>
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>
            Page {(filters.page ?? 0) + 1}
          </Text>
          <Button
            variant="secondary"
            disabled={((filters.page ?? 0) + 1) * 12 >= total}
            onPress={() => router.setParams({ page: String((filters.page ?? 0) + 1) })}
          >
            Next
          </Button>
        </View>
      )}
    </Page>
  );
}
