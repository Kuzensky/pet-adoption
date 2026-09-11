import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import type { Pet } from '../modules/pets/types';
import {
  colors,
  motion,
  radius,
  serif,
  shadow,
  space,
  transition,
  useInteraction,
} from '../lib/theme';
import { Badge, Icon } from './ui';

/** Every pet image in the product uses this ratio. */
export const PET_ASPECT = 4 / 3;

export function PetCard({ pet }: { pet: Pet }) {
  const { active, handlers } = useInteraction();
  return (
    <Link href={{ pathname: '/pets/[id]', params: { id: pet.id } }} asChild>
      <Pressable
        accessibilityLabel={`Meet ${pet.name}, ${pet.age_label}, ${pet.breed}`}
        {...handlers}
        // Flattened for <Link asChild>, which forwards a single style object.
        style={StyleSheet.flatten([
          {
            borderWidth: 1,
            borderColor: active ? colors.primaryBorder : colors.line,
            borderRadius: radius.xl,
            overflow: 'hidden',
            backgroundColor: colors.surface,
            boxShadow: active ? shadow.raised : shadow.card,
            flex: 1,
          },
          transition('border-color, box-shadow', motion.base),
        ])}
      >
        <View style={{ aspectRatio: PET_ASPECT, backgroundColor: colors.surfaceAlt }}>
          {pet.media[0]?.url ? (
            <Image
              source={{ uri: pet.media[0].url }}
              accessibilityLabel={pet.media[0].alt_text}
              style={{ width: '100%', height: '100%' }}
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="paw-outline" size={48} color={colors.lineStrong} />
            </View>
          )}
          <View style={{ position: 'absolute', top: space.md, left: space.md }}>
            <Badge value={pet.availability} />
          </View>
        </View>
        <View style={{ padding: space.lg, gap: 6 }}>
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Text style={{ fontFamily: serif, fontSize: 24, color: colors.ink }} numberOfLines={1}>
              {pet.name}
            </Text>
            <Icon
              name={pet.sex === 'female' ? 'female-outline' : 'male-outline'}
              size={17}
              color={colors.muted}
            />
          </View>
          <Text style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>
            {pet.breed} · {pet.age_label}
          </Text>
          {!!pet.temperament.length && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
              {pet.temperament.slice(0, 2).map((t) => (
                <View
                  key={t}
                  style={{
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor: colors.line,
                    paddingHorizontal: space.sm,
                    paddingVertical: 3,
                    borderRadius: radius.sm - 4,
                  }}
                >
                  <Text style={{ fontSize: 11, color: colors.muted }}>{t}</Text>
                </View>
              ))}
            </View>
          )}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              marginTop: space.sm,
              paddingTop: space.md,
              borderTopWidth: 1,
              borderTopColor: colors.line,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>
              Meet {pet.name}
            </Text>
            <Icon name="arrow-forward" size={14} color={colors.primary} />
          </View>
        </View>
      </Pressable>
    </Link>
  );
}
