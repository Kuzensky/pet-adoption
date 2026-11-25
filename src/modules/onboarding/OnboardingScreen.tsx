import { useState } from 'react';
import { Image, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInLeft, FadeInRight, FadeOut, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useTheme } from '../../lib/appearance';
import { DisplayText, NativeText as Text } from '../../components/NativeTypography';
import { PillButton } from '../../components/NativeUI';
import { PawLinkMark } from '../../components/PawLinkMark';
import { PressScale, easeOut, rise } from '../../components/motion';
import { AppIcon } from '../../components/AppIcon';
import { Aura } from '../../components/Aura';
import { useOnboarding } from './state';
import { useAuth } from '../auth/provider';
import { safeDestination } from './profile';

const steps = [
  {
    title: 'Welcome to PawLink',
    body: 'Meet adoptable pets and learn about the individual shelters caring for them.',
    image: require('../../../assets/onboarding/discover-pets.png'),
    imageAlt: 'PawLink dog mascot discovering pets with a magnifying glass',
  },
  {
    title: 'Meet them. Know them.',
    body: 'Talk with the right shelter, ask questions, and send an adoption application.',
    image: require('../../../assets/onboarding/pet-friendship.png'),
    imageAlt: 'PawLink dog and cat mascots sitting together beneath a heart',
  },
  {
    title: 'From hello to home',
    body: 'Keep track of appointments, decisions, handover, and support after adoption.',
    image: require('../../../assets/onboarding/welcome-home.png'),
    imageAlt: 'PawLink dog and cat mascots celebrating in front of a welcoming home',
  },
] as const;

/** One page dot; the current page stretches into a pill. */
function Dot({ active }: { active: boolean }) {
  const { c } = useTheme();
  const style = useAnimatedStyle(() => ({
    width: withTiming(active ? 26 : 8, { duration: 260, easing: easeOut }),
    backgroundColor: active ? c.inverse : c.surface3,
  }));
  return <Animated.View style={[{ height: 8, borderRadius: 4 }, style]} />;
}

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const { c } = useTheme();
  const { finish } = useOnboarding();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const goTo = (target: number) => { setDirection(target > step ? 1 : -1); setStep(target); };
  const leave = () => {
    void finish().then(() => {
      router.replace({ pathname: user ? '/profile-setup' : '/welcome', params: { next: safeDestination(next) } });
    });
  };
  const current = steps[step];
  const last = step === steps.length - 1;
  const enter = (direction > 0 ? FadeInRight : FadeInLeft).duration(420).easing(easeOut);

  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Aura height={height * 0.72} placement="center" />
    <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 520, paddingHorizontal: 24,
        paddingTop: Platform.OS === 'web' ? 22 : Math.max(insets.top + 8, 22), paddingBottom: Math.max(insets.bottom + 12, 28),
        minHeight: 660, gap: 18 }}>
        <Animated.View entering={rise(0)} style={{ height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {step > 0 ? <PressScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => goTo(step - 1)}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
              backgroundColor: c.surface, boxShadow: c.raised }}>
            <AppIcon name="chevron-left" size={20} color={c.ink} />
          </PressScale> : <PawLinkMark size={40} />}
        </Animated.View>

        {/* Stage: the mascot illustration, in its own colours, on the soft light. */}
        <View style={{ flex: 1, minHeight: 300, justifyContent: 'center' }}>
          <Animated.View key={`art-${step}`} entering={enter} exiting={FadeOut.duration(180)} style={{ height: 300 }}>
            <Image source={current.image} accessibilityLabel={current.imageAlt} resizeMode="contain"
              style={{ width: '100%', height: '100%' }} />
          </Animated.View>
        </View>

        <View accessible accessibilityLabel={`Step ${step + 1} of ${steps.length}`}
          style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {steps.map((item, index) => <Dot key={item.title} active={index === step} />)}
        </View>

        <Animated.View key={`copy-${step}`} entering={FadeInDown.duration(460).easing(easeOut)} style={{ gap: 10, alignItems: 'center' }}>
          <DisplayText accessibilityRole="header" style={{ fontSize: 32, lineHeight: 38, textAlign: 'center' }}>{current.title}</DisplayText>
          <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 320 }}>{current.body}</Text>
        </Animated.View>

        <Animated.View entering={rise(3)} style={{ gap: 12, marginTop: 6 }}>
          <PillButton label={last ? 'Get started' : 'Continue'} onPress={() => last ? leave() : goTo(step + 1)} />
          {!last && <PillButton label="Skip" tone="soft" onPress={leave} />}
        </Animated.View>
      </View>
    </ScrollView>
  </View>;
}
