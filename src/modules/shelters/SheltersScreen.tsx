import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Animated from 'react-native-reanimated';
import { api, errorMessage } from '../pets/api';
import { NativeEmpty, NativePage, TextAction } from '../../components/NativeUI';
import { NativeText as Text, typeScale } from '../../components/NativeTypography';
import { Shimmer } from '../../components/fx';
import { rise } from '../../components/motion';
import { useTheme } from '../../lib/appearance';
import { ShelterCard } from './ShelterCard';

/** Every shelter on PawLink, each with the number of animals it is caring for. */
export default function SheltersScreen() {
  const { c } = useTheme();
  const shelters = useQuery({ queryKey: ['shelters'], queryFn: () => api.shelters() });
  const animals = shelters.data?.reduce((sum, s) => sum + s.in_care + s.on_hold, 0) ?? 0;

  return <NativePage header contentContainerStyle={{ gap: 14 }}>
    <Animated.View entering={rise(0)}>
      <Text style={[typeScale.subhead, { color: c.ink2 }]}>
        {shelters.data
          ? `${shelters.data.length} ${shelters.data.length === 1 ? 'shelter' : 'shelters'} caring for ${animals} ${animals === 1 ? 'animal' : 'animals'}.`
          : 'Shelters on PawLink and the animals they are caring for.'}
      </Text>
    </Animated.View>
    {shelters.isLoading ? <View style={{ gap: 12 }}>
      {[0, 1, 2].map(i => <Shimmer key={i} style={{ height: 96, borderRadius: 24 }} />)}
    </View> : shelters.error ? <NativeEmpty icon="alert-triangle" title="Couldn’t load shelters" body={errorMessage(shelters.error)}>
      <TextAction label="Try again" onPress={() => void shelters.refetch()} />
    </NativeEmpty> : shelters.data?.length ? shelters.data.map((shelter, index) =>
      <Animated.View key={shelter.id} entering={rise(index + 1, { step: 70 })}>
        <ShelterCard shelter={shelter} />
      </Animated.View>)
      : <NativeEmpty icon="home" title="No shelters yet" body="Shelters appear here once they join PawLink." />}
  </NativePage>;
}
