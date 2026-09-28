import { useState } from 'react';
import { Image, Platform, Pressable, View, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import {
  Page,
  Body,
  Button,
  Heading,
  Eyebrow,
  Badge,
  Card,
  Notice,
  Loading,
  ErrorState,
  Empty,
  Icon,
  styles,
} from '../../components/ui';
import { PET_ASPECT } from '../../components/PetCard';
import { colors, radius, space, useLayout } from '../../lib/theme';
import NativePetDetailScreen from './NativePetDetailScreen';

export default function PetDetailScreen() {
  if (Platform.OS !== 'web') return <NativePetDetailScreen />;
  return <WebPetDetailScreen />;
}

function WebPetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useLayout();
  const [photo, setPhoto] = useState(0);
  const query = useQuery({ queryKey: ['pets', id], queryFn: () => api.pets({}, id) });
  const pet = query.data?.[0];
  if (query.isLoading)
    return (
      <Page>
        <Loading />
      </Page>
    );
  if (query.error)
    return (
      <Page>
        <ErrorState error={query.error} retry={() => query.refetch()} />
      </Page>
    );
  if (!pet)
    return (
      <Page>
        <Empty
          title="This profile isn’t available"
          body="The pet may have found a home or the shelter may be updating their profile."
        >
          <Button href="/pets">Browse other pets</Button>
        </Empty>
      </Page>
    );
  const wide = width >= 850;
  return (
    <Page>
      <View style={{ alignItems: 'flex-start' }}>
        <Button href="/pets" variant="ghost" icon="arrow-back" small>
          Back to all friends
        </Button>
      </View>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: space.xxxl }}>
        <View style={{ flex: 1, gap: space.md }}>
          <View
            style={{
              aspectRatio: PET_ASPECT,
              backgroundColor: colors.surfaceAlt,
              borderRadius: radius.xl,
              borderWidth: 1,
              borderColor: colors.line,
              overflow: 'hidden',
            }}
          >
            {pet.media[photo]?.url ? (
              <Image
                source={{ uri: pet.media[photo].url }}
                accessibilityLabel={pet.media[photo].alt_text}
                style={{ width: '100%', height: '100%' }}
              />
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="paw-outline" size={64} color={colors.lineStrong} />
              </View>
            )}
          </View>
          {pet.media.length > 1 && (
            <View style={[styles.row, { gap: space.sm }]}>
              {pet.media.map((m, i) => (
                <Pressable
                  key={m.path || i}
                  onPress={() => setPhoto(i)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: photo === i }}
                  accessibilityLabel={`View photo ${i + 1}: ${m.alt_text}`}
                  style={{
                    width: 76,
                    aspectRatio: PET_ASPECT,
                    borderWidth: photo === i ? 2 : 1,
                    borderColor: photo === i ? colors.primary : colors.line,
                    borderRadius: radius.md,
                    overflow: 'hidden',
                    backgroundColor: colors.surfaceAlt,
                  }}
                >
                  <Image source={{ uri: m.url }} style={{ width: '100%', height: '100%' }} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
        <View style={{ flex: 1, gap: space.lg }}>
          <Eyebrow>A NEW BEST FRIEND, A NEW BEGINNING</Eyebrow>
          <Heading>Meet {pet.name}.</Heading>
          <Badge value={pet.availability} />
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: space.md,
              paddingVertical: space.md,
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: colors.line,
            }}
          >
            {[
              ['Breed', pet.breed],
              ['Age', pet.age_label],
              ['Sex', pet.sex],
              ['Size', pet.size],
            ].map(([label, value]) => (
              <View key={label} style={{ minWidth: 92, gap: 2 }}>
                <Text style={[styles.overline, { color: colors.muted }]}>
                  {label.toUpperCase()}
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: '600',
                    color: colors.ink,
                    textTransform: 'capitalize',
                  }}
                >
                  {value}
                </Text>
              </View>
            ))}
          </View>
          {!!pet.temperament.length && (
            <View style={[styles.row, { gap: space.sm }]}>
              {pet.temperament.map((t) => (
                <Badge key={t} value={t} />
              ))}
            </View>
          )}
          <Body>{pet.description}</Body>
          <Card tone="success">
            <Heading level={3}>A home that helps me thrive</Heading>
            <Body style={{ fontSize: 14 }}>{pet.care_requirements}</Body>
          </Card>
          <View style={{ alignItems: 'stretch', gap: space.sm }}>
            <Button
              href={{ pathname: '/pets/[id]/apply', params: { id } }}
              disabled={pet.availability !== 'in_care'}
              icon="heart-outline"
              fullWidth
            >
              {pet.availability === 'on_hold' ? 'Currently on hold' : `Apply to adopt ${pet.name}`}
            </Button>
            <Body style={{ fontSize: 12, lineHeight: 19 }}>
              An application starts a conversation. Our team reviews each one with care, discusses
              your needs, and helps you prepare for a good match.
            </Body>
          </View>
        </View>
      </View>
      <Notice>
        Public profiles share care needs only. Medical documents and internal shelter notes stay
        private. Our staff will discuss relevant health information with you during the adoption
        process.
      </Notice>
    </Page>
  );
}
