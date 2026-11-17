import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Link } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../pets/api';
import Feather from '@expo/vector-icons/Feather';
import type { Shelter } from '../pets/types';
import { PetPhoto, StatusPill } from '../../components/NativeUI';
import { NativeText as Text, typeScale } from '../../components/NativeTypography';
import { PressScale } from '../../components/motion';
import { useTheme } from '../../lib/appearance';

/** A shelter's photo, fading in once it loads. */
export function ShelterPhoto({ shelter, style }: { shelter: Shelter; style: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const opacity = useSharedValue(0);
  const fadeIn = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <View style={[{ overflow: 'hidden', backgroundColor: c.surface2 }, style]}>
    {!!shelter.photo_url && <Animated.Image source={{ uri: shelter.photo_url }} accessibilityLabel={`${shelter.name}`}
      onLoad={() => { opacity.value = withTiming(1, { duration: 420 }); }} resizeMode="cover"
      style={[{ width: '100%', height: '100%' }, fadeIn]} />}
  </View>;
}

/** A shelter at a glance: name, city and how many animals it is caring for. Opens its page. */
export function ShelterCard({ shelter, width }: { shelter: Shelter; width?: number }) {
  const { c } = useTheme();
  // Same query as the shelter page, so opening it shows its animals at once.
  const pets = useQuery({ queryKey: ['pets', 'shelter', shelter.id], queryFn: () => api.pets({ shelter: shelter.id }) });
  const photos = (pets.data ?? []).filter(pet => pet.media[0]?.url);
  const label = `${shelter.name}${shelter.city ? `, ${shelter.city}` : ''}, ${shelter.in_care} in care`;
  return <Link href={{ pathname: '/shelters/[id]', params: { id: shelter.id } }} asChild>
    <PressScale accessibilityRole="link" accessibilityLabel={label} haptic="soft" scaleTo={0.97}
      style={{ width, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24,
        backgroundColor: c.surface, boxShadow: c.raised }}>
      {/* The shelter's photo, else one of its animals, else a house badge; plus an animal avatar. */}
      <View style={{ width: 64, height: 64 }}>
        {shelter.photo_url ? <ShelterPhoto shelter={shelter} style={{ width: 64, height: 64, borderRadius: 18 }} />
          : photos[0] ? <PetPhoto pet={photos[0]} style={{ width: 64, height: 64, borderRadius: 18 }} />
          : <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: c.highlightSoft,
            alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="home" size={22} color={c.onHighlight} />
          </View>}
        {!!photos[shelter.photo_url ? 0 : 1] && <PetPhoto pet={photos[shelter.photo_url ? 0 : 1]} style={{ position: 'absolute', right: -6, bottom: -6, width: 30, height: 30,
          borderRadius: 15, borderWidth: 2, borderColor: c.surface }} />}
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ gap: 2 }}>
          <Text numberOfLines={1} style={typeScale.headline}>{shelter.name}</Text>
          {!!shelter.city && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Feather name="map-pin" size={12} color={c.ink3} />
            <Text numberOfLines={1} style={[typeScale.subhead, { color: c.ink2 }]}>{shelter.city}</Text>
          </View>}
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <StatusPill tone="accentSoft" label={`${shelter.in_care} in care`} />
          {shelter.on_hold > 0 && <StatusPill tone="softYellow" label={`${shelter.on_hold} on hold`} />}
        </View>
      </View>
      <Feather name="chevron-right" size={18} color={c.ink3} />
    </PressScale>
  </Link>;
}
