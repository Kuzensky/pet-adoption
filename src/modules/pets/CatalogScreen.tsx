import { useEffect, useState } from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import {
  Page,
  TitleBlock,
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
import type { Filters } from './types';
export default function CatalogScreen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const columns = width >= 950 ? 3 : width >= 600 ? 2 : 1;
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
  return (
    <Page>
      <TitleBlock
        eyebrow="FIND YOUR KIND OF COMPANION"
        title="Some things just click."
        subtitle="A wagging tail. A gentle purr. Explore their stories and find a friend whose needs fit your life."
      />
      <View style={{ gap: 20 }}>
        <View
          style={{
            flexDirection: width >= 700 ? 'row' : 'column',
            gap: 16,
            alignItems: width >= 700 ? 'flex-end' : undefined,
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
          <Choices
            label="Who are you looking for?"
            value={filters.species || ''}
            onChange={(v) => select('species', v)}
            options={[
              { label: 'All friends', value: '' },
              { label: 'Dogs', value: 'dog' },
              { label: 'Cats', value: 'cat' },
              { label: 'Other pets', value: 'other' },
            ]}
          />
          <Button variant="secondary" icon="options-outline" onPress={() => setExpanded(!expanded)}>
            {expanded ? 'Fewer filters' : 'More filters'}
          </Button>
        </View>
        {!!expanded && (
          <View style={{ gap: 20, padding: 20, backgroundColor: '#EDF2E8', borderRadius: 16 }}>
            {[
              { key: 'age', label: 'Age', values: ['baby', 'young', 'adult', 'senior'] },
              { key: 'size', label: 'Size', values: ['small', 'medium', 'large'] },
              { key: 'sex', label: 'Sex', values: ['female', 'male', 'unknown'] },
              { key: 'availability', label: 'Availability', values: ['in_care', 'on_hold'] },
            ].map((f) => (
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
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Body>
            {pets.isLoading
              ? 'Finding your friends…'
              : `${total} ${total === 1 ? 'companion' : 'companions'} to get to know`}
          </Body>
          {!!active && (
            <Button
              variant="ghost"
              small
              onPress={() => {
                setSearch('');
                router.replace('/pets');
              }}
            >
              Clear filters
            </Button>
          )}
        </View>
      </View>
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
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20 }}>
          {pets.data.map((p) => (
            <View
              key={p.id}
              style={{ width: columns === 3 ? '31.8%' : columns === 2 ? '48%' : '100%' }}
            >
              <PetCard pet={p} />
            </View>
          ))}
        </View>
      )}
      {total > 12 && (
        <View style={[styles.row, { justifyContent: 'center' }]}>
          <Button
            variant="secondary"
            disabled={!filters.page}
            onPress={() => router.setParams({ page: String((filters.page ?? 0) - 1) })}
          >
            Previous
          </Button>
          <Text>Page {(filters.page ?? 0) + 1}</Text>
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
