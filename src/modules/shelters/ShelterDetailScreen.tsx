import { Linking, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated from 'react-native-reanimated';
import Feather from '@expo/vector-icons/Feather';
import { api, errorMessage } from '../pets/api';
import { NativeEmpty, NativePage, NativePetCard, NativeSectionTitle, PetPhoto, PillButton, Surface, TextAction } from '../../components/NativeUI';
import type { Pet, Shelter } from '../pets/types';
import { ShelterPhoto } from './ShelterCard';
import { DisplayText, NativeText as Text, typeScale } from '../../components/NativeTypography';
import { Shimmer, StatNumber } from '../../components/fx';
import { PressScale, rise } from '../../components/motion';
import { useTheme } from '../../lib/appearance';

const GAP = 12;

/** One contact line (email, phone, address); tappable when it can open another app. */
function ContactRow({ icon, label, url }: { icon: 'mail' | 'phone' | 'map-pin'; label: string; url?: string }) {
  const { c } = useTheme();
  const content = <>
    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name={icon} size={15} color={c.accentText} />
    </View>
    <Text numberOfLines={2} style={[typeScale.callout, { flex: 1, color: url ? c.accentText : c.ink }]}>{label}</Text>
  </>;
  const style = { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 } as const;
  return url
    ? <PressScale accessibilityRole="link" accessibilityLabel={label} onPress={() => void Linking.openURL(url)} style={style}>{content}</PressScale>
    : <View accessible style={style}>{content}</View>;
}

/** Cover mosaic: the shelter's photo (or its first animal) large, then two of its animals stacked. */
function PhotoCover({ shelter, pets }: { shelter: Shelter; pets: Pet[] }) {
  const [first, ...others] = pets;
  const rest = (shelter.photo_url ? pets : others).slice(0, 2);
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={{ height: 200, flexDirection: 'row', gap: 4, borderRadius: 28, overflow: 'hidden' }}>
    {shelter.photo_url ? <ShelterPhoto shelter={shelter} style={{ flex: 2 }} /> : <PetPhoto pet={first} style={{ flex: 2 }} />}
    {!!rest.length && <View style={{ flex: 1, gap: 4 }}>
      {rest.map(pet => <PetPhoto key={pet.id} pet={pet} style={{ flex: 1 }} />)}
    </View>}
  </View>;
}

/** A shelter's details and every animal it currently has in care. */
export default function ShelterDetailScreen() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 40 - GAP) / 2);
  const shelter = useQuery({ queryKey: ['shelters', id], queryFn: () => api.shelters(id) });
  const pets = useQuery({ queryKey: ['pets', 'shelter', id], queryFn: () => api.pets({ shelter: id }) });
  const info = shelter.data?.[0];

  if (shelter.isLoading) return <NativePage header>
    <Shimmer style={{ height: 180, borderRadius: 28 }} />
    <Shimmer style={{ height: 214, width: cardWidth, borderRadius: 28 }} />
  </NativePage>;
  if (shelter.error || !info) return <NativePage header>
    <NativeEmpty icon="alert-triangle" title={shelter.error ? 'Couldn’t load this shelter' : 'This shelter isn’t listed'}
      body={shelter.error ? errorMessage(shelter.error) : undefined}>
      <TextAction label={shelter.error ? 'Try again' : 'All shelters'} href={shelter.error ? undefined : '/shelters'}
        onPress={shelter.error ? () => void shelter.refetch() : undefined} />
    </NativeEmpty>
  </NativePage>;

  const list = pets.data ?? [];
  const photos = list.filter(pet => pet.media[0]?.url);
  return <NativePage header contentContainerStyle={{ gap: 20 }}>
    <Stack.Screen options={{ title: info.name }} />
    {(!!info.photo_url || !!photos.length) && <Animated.View entering={rise(0)}><PhotoCover shelter={info} pets={photos} /></Animated.View>}
    <Animated.View entering={rise(0)}>
      <Surface style={{ gap: 16 }}>
        <View style={{ gap: 4 }}>
          <DisplayText accessibilityRole="header" style={typeScale.title}>{info.name}</DisplayText>
          {!!info.description && <Text style={[typeScale.body, { color: c.ink2 }]}>{info.description}</Text>}
        </View>
        <View style={{ flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line, paddingTop: 14 }}>
          {[['In care', info.in_care], ['On hold', info.on_hold]].map(([label, value], index) =>
            <View key={label} accessible accessibilityLabel={`${value} ${label}`}
              style={{ flex: 1, gap: 2, paddingLeft: index ? 14 : 0, borderLeftWidth: index ? StyleSheet.hairlineWidth : 0, borderColor: c.line }}>
              <StatNumber value={Number(value)} size={26} delay={120 + index * 90} color={index ? c.ink : c.accentText} />
              <Text style={[typeScale.footnote, { color: c.ink2 }]}>{label}</Text>
            </View>)}
        </View>
        {(info.email || info.phone || info.address || info.city) && <View style={{ gap: 4 }}>
          {!!info.address && <ContactRow icon="map-pin" label={info.address}
            url={`https://maps.apple.com/?q=${encodeURIComponent(info.address)}`} />}
          {!info.address && !!info.city && <ContactRow icon="map-pin" label={info.city} />}
          {!!info.phone && <ContactRow icon="phone" label={info.phone} url={`tel:${info.phone.replace(/[^+\d]/g, '')}`} />}
          {!!info.email && <ContactRow icon="mail" label={info.email} url={`mailto:${info.email}`} />}
        </View>}
        <PillButton label="Message this shelter" href={{pathname:'/messages/new',params:{shelter:info.id}}} />
        <TextAction label="Apply to volunteer here" href={{pathname:'/volunteer',params:{shelter:info.id}}} />
      </Surface>
    </Animated.View>
    <Surface><NativeSectionTitle title="Plan a visit" />
      <Text style={{lineHeight:22}}>{info.opening_hours||'Contact this shelter to arrange a visit. Visiting hours have not been published yet.'}</Text>
    </Surface>
    <Surface><NativeSectionTitle title="Adopting from this shelter" />
      {!!info.adoption_requirements&&<><Text style={{fontWeight:'700'}}>Requirements</Text><Text style={{lineHeight:22}}>{info.adoption_requirements}</Text></>}
      {!!info.adoption_process&&<><Text style={{fontWeight:'700'}}>Adoption process</Text><Text style={{lineHeight:22}}>{info.adoption_process}</Text></>}
      {!info.adoption_requirements&&!info.adoption_process&&<Text style={{lineHeight:22}}>Ask this shelter about its application, interview, and handover requirements before applying.</Text>}
    </Surface>

    <Animated.View entering={rise(1)} style={{ gap: 14 }}>
      <NativeSectionTitle title="Animals in care" />
      {pets.isLoading ? <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[0, 1].map(i => <Shimmer key={i} style={{ width: cardWidth, height: 214, borderRadius: 28 }} />)}
      </View> : pets.error ? <NativeEmpty icon="alert-triangle" title="Couldn’t load these animals" body={errorMessage(pets.error)}>
        <TextAction label="Try again" onPress={() => void pets.refetch()} />
      </NativeEmpty> : list.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: GAP }}>
        {list.map((pet, index) => <Animated.View key={pet.id} entering={rise(index + 2, { step: 70 })}>
          <NativePetCard pet={pet} width={cardWidth} />
        </Animated.View>)}
      </View> : <NativeEmpty icon="heart" title="No animals listed right now" body="Check back soon." />}
    </Animated.View>
  </NativePage>;
}
