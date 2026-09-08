import { useState } from 'react';
import { Image, Pressable, View, Text, useWindowDimensions } from 'react-native';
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
import { colors } from '../../lib/theme';
export default function PetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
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
  return (
    <Page>
      <View style={{ alignItems: 'flex-start' }}>
        <Button href="/pets" variant="ghost" icon="arrow-back" small>
          Back to all friends
        </Button>
      </View>
      <View style={{ flexDirection: width >= 850 ? 'row' : 'column', gap: 36 }}>
        <View style={{ flex: 1, gap: 14 }}>
          <View
            style={{
              aspectRatio: 1,
              backgroundColor: colors.pale,
              borderRadius: 24,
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
                <Icon name="paw-outline" size={70} />
              </View>
            )}
          </View>
          {pet.media.length > 1 && (
            <View style={styles.row}>
              {pet.media.map((m, i) => (
                <Pressable
                  key={m.path || i}
                  onPress={() => setPhoto(i)}
                  accessibilityLabel={`View photo ${i + 1}: ${m.alt_text}`}
                  style={{
                    width: 70,
                    height: 70,
                    borderWidth: photo === i ? 3 : 0,
                    borderColor: colors.green,
                    borderRadius: 10,
                    overflow: 'hidden',
                  }}
                >
                  <Image source={{ uri: m.url }} style={{ width: '100%', height: '100%' }} />
                </Pressable>
              ))}
            </View>
          )}
        </View>
        <View style={{ flex: 1, gap: 22 }}>
          <Eyebrow>A NEW BEST FRIEND, A NEW BEGINNING</Eyebrow>
          <Heading>Meet {pet.name}.</Heading>
          <Badge value={pet.availability} />
          <Body>
            {pet.breed} · {pet.age_label} · {pet.sex} · {pet.size}
          </Body>
          <View style={styles.row}>
            {pet.temperament.map((t) => (
              <Badge key={t} value={t} />
            ))}
          </View>
          <Body>{pet.description}</Body>
          <Card>
            <Heading level={3}>A home that helps me thrive</Heading>
            <Body>{pet.care_requirements}</Body>
          </Card>
          <Button
            href={{ pathname: '/pets/[id]/apply', params: { id } }}
            disabled={pet.availability !== 'in_care'}
            icon="heart-outline"
          >
            {pet.availability === 'on_hold' ? 'Currently on hold' : `Apply to adopt ${pet.name}`}
          </Button>
          <Body style={{ fontSize: 12 }}>
            An application starts a conversation. Our team reviews each one with care, discusses
            your needs, and helps you prepare for a good match.
          </Body>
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
