import { useState } from 'react';
import { Image, Platform, Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/ui';
import { colors } from '../../lib/theme';
import { nativeColors } from '../../components/NativeUI';
import { DisplayText, NativeText as Text } from '../../components/NativeTypography';
import { PawLinkMark } from '../../components/PawLinkMark';
import { useOnboarding } from './state';
import { useAuth } from '../auth/provider';

const steps = [
  {
    title: 'Welcome to PawLink.',
    body: 'Good homes start with good introductions. Meet the animals our shelter knows and cares for.',
    caption: 'HELLO, NEW FRIEND',
    image: require('../../../assets/onboarding/discover-pets.png'),
    imageAlt: 'PawLink dog mascot discovering pets with a magnifying glass',
  },
  {
    title: 'Meet them. Know them.',
    body: 'Explore real pet profiles, learn their care needs, and start a conversation with our team.',
    caption: 'ADOPT WITH CARE',
    image: require('../../../assets/onboarding/pet-friendship.png'),
    imageAlt: 'PawLink dog and cat mascots sitting together beneath a heart',
  },
  {
    title: 'Look out for every paw.',
    body: 'A private report helps our team review an animal in need. PawLink is not an emergency service.',
    caption: 'A LITTLE HELP MATTERS',
    image: require('../../../assets/onboarding/welcome-home.png'),
    imageAlt: 'PawLink dog and cat mascots celebrating in front of a welcoming home',
  },
] as const;

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const { finish } = useOnboarding();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const go = (destination: '/' | '/pets' | '/report' | '/volunteer') => {
    void finish().then(() => {
      if (Platform.OS === 'web') router.replace(destination);
      else if (user) router.replace('/');
      else router.replace({ pathname: '/auth', params: { next: '/', welcome: '1' } });
    });
  };
  return <ScrollView style={{ flex: 1, backgroundColor: '#FFFFFF' }}
    contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingBottom: 32 }}>
    <View style={{ flex: 1, width: '100%', maxWidth: 560, paddingHorizontal: 24,
      paddingTop: Platform.OS === 'web' ? 22 : Math.max(insets.top + 12, 22), minHeight: 650,
      justifyContent: 'space-between', gap: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <PawLinkMark size={46} />
        <Pressable accessibilityRole="button" onPress={() => go('/')}
          style={{ minHeight: 44, minWidth: 56, alignItems: 'flex-end', justifyContent: 'center' }}>
          <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 14 }}>Skip</Text>
        </Pressable>
      </View>

      <View style={{ height: 300, backgroundColor: '#FFFFFF',
        alignItems: 'center', justifyContent: 'center' }}>
        <Image source={steps[step].image} accessibilityLabel={steps[step].imageAlt}
          resizeMode="contain" style={{ width: '100%', height: '100%' }} />
      </View>

      <View style={{ gap: 11 }}>
        <Text style={{ color: nativeColors.red, fontSize: 12, fontWeight: '800', letterSpacing: 1.4 }}>
          0{step + 1} / 03
        </Text>
        <DisplayText accessibilityRole="header" style={{ color: colors.ink, fontSize: 35, lineHeight: 39,
          letterSpacing: -0.7 }}>{steps[step].title}</DisplayText>
        <Text style={{ color: nativeColors.secondary, fontSize: 15, lineHeight: 23 }}>{steps[step].body}</Text>
      </View>

      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 7, marginBottom: 3 }}>
          {steps.map((item, i) => <View key={item.caption} style={{ width: i === step ? 22 : 7, height: 7,
            borderRadius: 4, backgroundColor: i === step ? nativeColors.blue : nativeColors.separator }} />)}
        </View>
        <Pressable accessibilityRole="button" onPress={() => step < 2 ? setStep(step + 1) : go('/pets')}
          style={{ minHeight: 55, borderRadius: 14, backgroundColor: nativeColors.yellow,
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }}>
          <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '800' }}>{step < 2 ? 'Continue' : Platform.OS === 'web' ? 'Browse pets' : 'Continue to sign in'}</Text>
          <Icon name="arrow-forward" size={20} color={colors.ink} />
        </Pressable>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {step > 0 ? <Pressable accessibilityRole="button" onPress={() => setStep(step - 1)}
            style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: nativeColors.blue, fontWeight: '700' }}>Back</Text></Pressable> :
            <Pressable accessibilityRole="button" onPress={() => go('/')}
              style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: nativeColors.blue, fontWeight: '700' }}>{Platform.OS === 'web' ? 'Explore as guest' : 'Sign in instead'}</Text></Pressable>}
          {Platform.OS === 'web' && step === 2 && <Pressable accessibilityRole="button" onPress={() => go('/report')}
            style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: nativeColors.red, fontWeight: '700' }}>Report an animal</Text></Pressable>}
        </View>
      </View>
    </View>
  </ScrollView>;
}
