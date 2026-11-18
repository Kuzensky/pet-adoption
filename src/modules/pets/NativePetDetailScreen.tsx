import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Link, Stack, useLocalSearchParams } from 'expo-router';
import type { NativeStackHeaderItem } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated from 'react-native-reanimated';
import { api } from './api';
import { NativeEmpty, PetPhoto, PetPhotoPlaceholder, PillButton, StatusPill, Surface, TextAction } from '../../components/NativeUI';
import { DisplayText, NativeText as Text, typeScale } from '../../components/NativeTypography';
import { Shimmer } from '../../components/fx';
import { PressScale, rise } from '../../components/motion';
import Feather from '@expo/vector-icons/Feather';
import { useTheme } from '../../lib/appearance';
import { withAlpha } from '../../lib/theme';
import { EdgeBlur, Glass } from '../../components/glass';
import { sharePet } from '../../components/share';
import { TraitMeter } from './components/TraitMeter';
import { useSavedPets } from './useSavedPets';
import { hasPublicHealth, healthFacts } from './health';
import { errorMessage } from './api';

const lifeStages = ['baby', 'young', 'adult', 'senior'];
const sizes = ['small', 'medium', 'large'];
const capitalize = (value: string) => value ? value[0].toUpperCase() + value.slice(1) : value;
// iOS draws the photo under a transparent native header; the back button floats on it.
const transparentHeader = { headerTransparent: true, title: '', headerShadowVisible: false };

function Centered({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  return <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: 20 }}>{children}</View>;
}

export default function NativePetDetailScreen() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const saved=useSavedPets();
  const query = useQuery({ queryKey: ['pets', id], queryFn: () => api.pets({}, id) });
  const pet = query.data?.[0];
  // The owning shelter's public profile: where the pet is and how adopting works there.
  const shelter = useQuery({ queryKey: ['shelters', 'profile', pet?.shelter_id], enabled: !!pet?.shelter_id,
    queryFn: () => api.shelters(pet!.shelter_id) });
  const home = shelter.data?.[0];
  const heroHeight = Math.min(Math.round(width * 1.04), 470);
  const ios = Platform.OS === 'ios';

  if (query.isLoading) return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Stack.Screen options={transparentHeader} />
    <Shimmer style={{ height: heroHeight, borderRadius: 0, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 }} />
    <View style={{ padding: 20, gap: 12 }}>
      <Shimmer style={{ height: 56, width: '55%', borderRadius: 16 }} />
      <Shimmer style={{ height: 18, width: '40%', borderRadius: 9 }} />
      <Shimmer style={{ height: 120, borderRadius: 28, marginTop: 10 }} />
    </View>
  </View>;
  if (query.error) return <Centered>
    <NativeEmpty title="Couldn’t load this pet" body="Check your connection.">
      <TextAction label="Try again" onPress={() => void query.refetch()} />
    </NativeEmpty>
  </Centered>;
  if (!pet) return <Centered>
    <NativeEmpty title="This pet isn’t listed anymore">
      <TextAction label="Browse pets" href="/pets" />
    </NativeEmpty>
  </Centered>;
  const available = pet.availability === 'in_care';
  const hasPhoto = !!pet.media[0]?.url;
  const stats = [['Age', pet.age_label], ['Size', capitalize(pet.size)], ['Sex', capitalize(pet.sex)]];
  // A native bar button: iOS 26 renders it as Liquid Glass beside the back button.
  const shareItem = (): NativeStackHeaderItem[] => [{
    type: 'button',
    label: '',
    accessibilityLabel: `Share ${pet.name}`,
    icon: { type: 'sfSymbol', name: 'square.and.arrow.up' },
    identifier: 'pawlink.pet.share',
    tintColor: c.ink,
    onPress: () => void sharePet(pet),
  }];

  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Stack.Screen options={{ ...transparentHeader, ...(ios ? { unstable_headerRightItems: shareItem } : {}) }} />
    <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="never" indicatorStyle={c.mode === 'dark' ? 'white' : 'black'}
      contentContainerStyle={{ paddingBottom: 132 + insets.bottom }}>
      {/* Hero: full-bleed photo, and where a tapped pet card zooms to (Apple's zoom transition). */}
      <Link.AppleZoomTarget>
        <View style={{ height: heroHeight, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden',
          backgroundColor: c.surface2 }}>
          {hasPhoto ? <PetPhoto pet={pet} style={{ width: '100%', height: '100%' }} /> : <PetPhotoPlaceholder large />}
          {ios && <LinearGradient pointerEvents="none" colors={[withAlpha(c.bg, 0.72), withAlpha(c.bg, 0)]}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 76 }} />}
        </View>
      </Link.AppleZoomTarget>

      <View style={{ paddingHorizontal: 20, marginTop: 20, gap: 20 }}>
        <Animated.View entering={rise(0)} style={{ gap: 6 }}>
          {!available && <StatusPill label="On hold" tone="yellow" />}
          <DisplayText accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}
            style={typeScale.largeTitle}>{pet.name}</DisplayText>
          <Text style={{ color: c.ink2, fontSize: 15 }}>{pet.breed}</Text>
          <PillButton compact tone="secondary" icon="heart" label={saved.isSaved(pet.id)?'Saved · remove':'Save pet'}
            loading={saved.toggle.isPending} onPress={()=>saved.toggle.mutate({pet,saved:!saved.isSaved(pet.id)})}/>
          {saved.toggle.error&&<Text accessibilityRole="alert" style={{color:c.danger}}>{errorMessage(saved.toggle.error)}</Text>}
          {!!pet.shelter_id && <Link href={{ pathname: '/shelters/[id]', params: { id: pet.shelter_id } }} asChild>
            <PressScale accessibilityRole="link" accessibilityLabel={`Cared for by ${pet.shelter_name}`} haptic="soft"
              style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6,
                paddingVertical: 8, paddingLeft: 10, paddingRight: 12, borderRadius: 999, backgroundColor: c.highlightSoft }}>
              <Feather name="home" size={14} color={c.onHighlight} />
              <Text style={{ fontSize: 13, fontWeight: '600', color: c.onHighlight }}>Cared for by {pet.shelter_name}</Text>
              <Feather name="chevron-right" size={14} color={c.onHighlight} />
            </PressScale>
          </Link>}
        </Animated.View>

        <Animated.View entering={rise(1)}>
          <Surface style={{ flexDirection: 'row', paddingVertical: 16, paddingHorizontal: 6, gap: 0 }}>
            {stats.map(([label, value], index) => <View key={label} accessible accessibilityLabel={`${label}: ${value}`}
              style={{ flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 6,
                borderLeftWidth: index ? StyleSheet.hairlineWidth : 0, borderColor: c.lineStrong }}>
              <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '600' }}>{label}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 15, fontWeight: '700' }}>{value}</Text>
            </View>)}
          </Surface>
        </Animated.View>

        <Animated.View entering={rise(2)}>
          <Surface style={{ gap: 20 }}>
            <TraitMeter label="Life stage" steps={lifeStages.map(capitalize)} index={lifeStages.indexOf(pet.age_group)} delay={250} />
            <TraitMeter label="Size" steps={sizes.map(capitalize)} index={sizes.indexOf(pet.size)} delay={380} />
          </Surface>
        </Animated.View>

        <Animated.View entering={rise(3)}>
          <Surface style={{ gap: 12 }}>
            <Text accessibilityRole="header" style={typeScale.headline}>About {pet.name}</Text>
            <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 23 }}>{pet.description}</Text>
            {!!pet.temperament.length && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {pet.temperament.map(trait => <View key={trait} style={{ borderRadius: 999, backgroundColor: c.surface2,
                paddingHorizontal: 14, paddingVertical: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: '700' }}>{trait}</Text>
              </View>)}
            </View>}
          </Surface>
        </Animated.View>

        <Animated.View entering={rise(4)}>
          <Surface style={{ gap: 12 }}>
            <Text accessibilityRole="header" style={typeScale.headline}>Care</Text>
            <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 23 }}>{pet.care_requirements}</Text>
          </Surface>
        </Animated.View>

        {hasPublicHealth(pet) && <Animated.View entering={rise(5)}>
          <Surface style={{ gap: 12 }}>
            <Text accessibilityRole="header" style={typeScale.headline}>Health</Text>
            {healthFacts(pet).map(fact => <View key={fact.label} accessible accessibilityLabel={`${fact.label}: ${fact.value}`}
              style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Text style={{ color: c.ink2, fontSize: 15 }}>{fact.label}</Text>
              <Text style={{ fontSize: 15, fontWeight: '600' }}>{fact.value}</Text>
            </View>)}
            {!!pet.health_summary?.trim() && <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 23 }}>{pet.health_summary}</Text>}
            <Text style={{ color: c.ink3, fontSize: 12, lineHeight: 17 }}>
              Shared by {pet.shelter_name ?? 'the shelter'}. Ask the shelter for full veterinary records before adopting.
            </Text>
          </Surface>
        </Animated.View>}

        {!!home && <Animated.View entering={rise(6)}>
          <Surface style={{ gap: 12 }}>
            <Text accessibilityRole="header" style={typeScale.headline}>Adopting {pet.name}</Text>
            {!!(home.city || home.address) && <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 23 }}>
              {pet.name} lives at {home.name}{home.city ? ` in ${home.city}` : ''}.</Text>}
            {!!home.adoption_requirements?.trim() && <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 15, fontWeight: '600' }}>What the shelter asks for</Text>
              <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 23 }}>{home.adoption_requirements}</Text>
            </View>}
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 15, fontWeight: '600' }}>How it works</Text>
              <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 23 }}>{home.adoption_process?.trim() ||
                'Apply in PawLink, talk with the shelter, meet the pet, and arrange handover once the shelter approves.'}</Text>
            </View>
          </Surface>
        </Animated.View>}
      </View>
    </ScrollView>

    {/* Floating glass toolbar over a progressive blur, clear of the home indicator. */}
    <EdgeBlur edge="bottom" height={insets.bottom + 120} />
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16,
      bottom: Math.max(insets.bottom - 6, 14) }}>
      <Glass delay={450} style={{ borderRadius: 36, padding: 6, flexDirection: 'row', gap: 6 }}>
        <View style={{ flex: 1 }}>
          <PillButton tone="clear" label={`Ask about ${pet.name}`} disabled={!pet.shelter_id}
            href={{pathname:'/messages/new',params:{shelter:pet.shelter_id??'',listing:pet.id}}} />
        </View>
        <View style={{ flex: 1 }}>
          <PillButton tone="primary" label={available ? 'Apply to adopt' : 'On hold'} disabled={!available}
            href={{ pathname: '/pets/[id]/apply', params: { id } }} />
        </View>
      </Glass>
    </View>
  </View>;
}
