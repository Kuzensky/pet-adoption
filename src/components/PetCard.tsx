import { Image, Pressable, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { Pet } from '../modules/pets/types';
import { colors, serif } from '../lib/theme';
import { Icon } from './ui';
export function PetCard({ pet }: { pet: Pet }) {
  return (
    <Link href={{ pathname: '/pets/[id]', params: { id: pet.id } }} asChild>
      <Pressable
        accessibilityLabel={`Meet ${pet.name}, ${pet.age_label}, ${pet.breed}`}
        style={{
          borderWidth: 1,
          borderColor: colors.line,
          borderRadius: 18,
          overflow: 'hidden',
          backgroundColor: 'white',
          flex: 1,
        }}
      >
        <View style={{ aspectRatio: 1.25, backgroundColor: colors.pale }}>
          {pet.media[0]?.url ? (
            <Image
              source={{ uri: pet.media[0].url }}
              accessibilityLabel={pet.media[0].alt_text}
              style={{ width: '100%', height: '100%' }}
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="paw-outline" size={54} color="#9AAE93" />
            </View>
          )}
          <View
            style={{
              position: 'absolute',
              top: 14,
              left: 14,
              backgroundColor: '#FFFFFFEF',
              borderRadius: 20,
              paddingHorizontal: 11,
              paddingVertical: 6,
            }}
          >
            <Text style={{ fontSize: 10, fontWeight: '600', color: colors.green }}>
              {pet.availability === 'in_care' ? 'LOOKING FOR LOVE' : 'ON HOLD'}
            </Text>
          </View>
        </View>
        <View style={{ padding: 20, gap: 8 }}>
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Text style={{ fontFamily: serif, fontSize: 28, color: colors.ink }}>{pet.name}</Text>
            <Icon
              name={pet.sex === 'female' ? 'female-outline' : 'male-outline'}
              size={18}
              color={colors.muted}
            />
          </View>
          <Text style={{ fontSize: 13, color: colors.muted }}>
            {pet.breed} · {pet.age_label}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 5 }}>
            {pet.temperament.slice(0, 2).map((t) => (
              <View
                key={t}
                style={{
                  backgroundColor: colors.background,
                  paddingHorizontal: 9,
                  paddingVertical: 5,
                  borderRadius: 5,
                }}
              >
                <Text style={{ fontSize: 11, color: colors.muted }}>{t}</Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.green }}>
              Meet {pet.name}
            </Text>
            <Icon name="arrow-forward" size={15} color={colors.green} />
          </View>
        </View>
      </Pressable>
    </Link>
  );
}
