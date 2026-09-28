import { ActivityIndicator, Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { NativeEmpty, PetPhotoPlaceholder, nativeColors } from '../../components/NativeUI';
import { DisplayText, NativeText as Text } from '../../components/NativeTypography';
import { Icon } from '../../components/ui';
import { colors } from '../../lib/theme';

export default function NativePetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const query = useQuery({ queryKey: ['pets', id], queryFn: () => api.pets({}, id) });
  const pet = query.data?.[0];
  if (query.isLoading) return <View style={{ flex: 1, backgroundColor: nativeColors.canvas, justifyContent: 'center' }}>
    <ActivityIndicator color={colors.primary} />
  </View>;
  if (query.error) return <View style={{ flex: 1, backgroundColor: nativeColors.canvas, justifyContent: 'center' }}>
    <NativeEmpty icon="cloud-offline-outline" title="Couldn’t load this pet" body="Check your connection and try again.">
      <Pressable accessibilityRole="button" onPress={() => void query.refetch()}><Text style={{ color: colors.primaryHover, fontWeight: '800' }}>Try again</Text></Pressable>
    </NativeEmpty>
  </View>;
  if (!pet) return <View style={{ flex: 1, backgroundColor: nativeColors.canvas, justifyContent: 'center' }}>
    <NativeEmpty title="This profile isn’t available" body="The pet may have found a home or the shelter may be updating their profile.">
      <Link href="/pets" style={{ color: colors.primaryHover, fontWeight: '800' }}>Browse other pets</Link>
    </NativeEmpty>
  </View>;

  return <ScrollView style={{ flex: 1, backgroundColor: nativeColors.canvas }} contentInsetAdjustmentBehavior="automatic"
    contentContainerStyle={{ paddingBottom: 84 }}>
    <View style={{ width, height: Math.min(width * 0.8, 350), backgroundColor: nativeColors.softBlue }}>
      {pet.media[0]?.url ? <Image source={{ uri: pet.media[0].url }} accessibilityLabel={pet.media[0].alt_text}
        style={{ width: '100%', height: '100%' }} resizeMode="cover" /> :
        <PetPhotoPlaceholder large />}
    </View>
    <View style={{ paddingHorizontal: 20, paddingTop: 24, gap: 24 }}>
      <View style={{ gap: 8 }}>
        <Text style={{ color: pet.availability === 'in_care' ? colors.primaryHover : nativeColors.secondary,
          fontSize: 12, fontWeight: '900', letterSpacing: 1.1 }}>
          {pet.availability === 'in_care' ? 'READY TO MEET' : 'CURRENTLY ON HOLD'}
        </Text>
        <DisplayText accessibilityRole="header" style={{ color: colors.ink, fontSize: 38, lineHeight: 42, letterSpacing: -1 }}>{pet.name}</DisplayText>
        <Text style={{ color: nativeColors.secondary, fontSize: 15 }}>{pet.breed} · {pet.age_label}</Text>
      </View>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: nativeColors.separator,
        paddingVertical: 15 }}>
        {[
          ['Age', pet.age_label], ['Size', pet.size], ['Sex', pet.sex],
        ].map(([label, value], index) => <View key={label} style={{ flex: 1, gap: 5,
          paddingLeft: index ? 14 : 0, borderLeftWidth: index ? 1 : 0, borderLeftColor: nativeColors.separator }}>
          <Text style={{ color: nativeColors.secondary, fontSize: 11, fontWeight: '700' }}>{label}</Text>
          <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 14, fontWeight: '800', textTransform: 'capitalize' }}>{value}</Text>
        </View>)}
      </View>
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 21, fontWeight: '800' }}>About {pet.name}</Text>
        <Text style={{ color: nativeColors.secondary, fontSize: 15, lineHeight: 23 }}>{pet.description}</Text>
        {!!pet.temperament.length && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {pet.temperament.map(trait => <View key={trait} style={{ borderRadius: 16, backgroundColor: '#FFFFFF',
            paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: nativeColors.separator }}>
            <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '700' }}>{trait}</Text>
          </View>)}
        </View>}
      </View>
      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 21, fontWeight: '800' }}>Care and home</Text>
        <Text style={{ color: nativeColors.secondary, fontSize: 15, lineHeight: 23 }}>{pet.care_requirements}</Text>
      </View>
      <View style={{ gap: 10 }}>
        <Link href={{ pathname: '/pets/[id]/apply', params: { id } }} asChild>
          <Pressable accessibilityRole="link" disabled={pet.availability !== 'in_care'}
            style={{ minHeight: 54, borderRadius: 17, backgroundColor: colors.primary,
              opacity: pet.availability === 'in_care' ? 1 : 0.5, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>
              {pet.availability === 'in_care' ? `Apply to adopt ${pet.name}` : 'Currently on hold'}
            </Text>
          </Pressable>
        </Link>
        <Text style={{ color: nativeColors.secondary, fontSize: 12, lineHeight: 18 }}>
          Applying starts a conversation. A shelter team member reviews every application personally.
        </Text>
      </View>
    </View>
  </ScrollView>;
}
