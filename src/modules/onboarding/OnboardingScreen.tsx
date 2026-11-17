import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, FadeOut } from 'react-native-reanimated';
import { Canvas, ColorMatrix, Image as SkiaImage, useImage, type SkImage } from '@shopify/react-native-skia';
import { useTheme } from '../../lib/appearance';
import { radius } from '../../lib/theme';
import { DisplayText, NativeText as Text, NumberText, fonts, typeScale } from '../../components/NativeTypography';
import { PawLinkMark } from '../../components/PawLinkMark';
import { PressScale, easeOut, rise } from '../../components/motion';
import { SegmentedBar } from '../../components/fx';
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

/** Rec. 709 luminance to gray, so the colored illustrations join the monochrome palette. */
const grayscale = [
  0.2126, 0.7152, 0.0722, 0, 0,
  0.2126, 0.7152, 0.0722, 0, 0,
  0.2126, 0.7152, 0.0722, 0, 0,
  0, 0, 0, 1, 0,
];

/** An onboarding illustration drawn through Skia in grayscale. */
function Illustration({ image, label }: { image: SkImage | null; label: string }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flex: 1 }}
    onLayout={event => {
      const { width, height } = event.nativeEvent.layout;
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    }}>
    {!!image && size.width > 0 && <Canvas pointerEvents="none" style={{ flex: 1 }}>
      <SkiaImage image={image} x={0} y={0} width={size.width} height={size.height} fit="contain">
        <ColorMatrix matrix={grayscale} />
      </SkiaImage>
    </Canvas>}
  </View>;
}

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const { c, dark } = useTheme();
  const { finish } = useOnboarding();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // Decode every illustration up front so changing steps never waits on one.
  const images = [useImage(steps[0].image), useImage(steps[1].image), useImage(steps[2].image)];
  const goTo = (next: number) => { setDirection(next > step ? 1 : -1); setStep(next); };
  const go = (destination: '/' | '/pets' | '/report' | '/volunteer') => {
    void finish().then(() => {
      if (Platform.OS === 'web') router.replace(destination);
      else if (user) router.replace('/');
      else router.replace({ pathname: '/auth', params: { next: '/', welcome: '1' } });
    });
  };
  const current = steps[step];
  const last = step === steps.length - 1;
  const nextLabel = !last ? 'Continue' : Platform.OS === 'web' ? 'Browse pets' : 'Continue to sign in';
  const enter = (direction > 0 ? FadeInRight : FadeInLeft).duration(420).easing(easeOut);

  return <ScrollView style={{ flex: 1, backgroundColor: c.bg }}
    contentContainerStyle={{ flexGrow: 1, alignItems: 'center', paddingBottom: 32 }}>
    <View style={{ flex: 1, width: '100%', maxWidth: 560, paddingHorizontal: 24,
      paddingTop: Platform.OS === 'web' ? 22 : Math.max(insets.top + 12, 22), minHeight: 650,
      justifyContent: 'space-between', gap: 22 }}>
      <Animated.View entering={rise(0)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <PawLinkMark size={42} />
        <PressScale accessibilityRole="button" onPress={() => go('/')}
          style={{ minHeight: 44, minWidth: 64, paddingHorizontal: 16, borderRadius: radius.pill,
            alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface2 }}>
          <Text style={{ fontWeight: '700', fontSize: 14 }}>Skip</Text>
        </PressScale>
      </Animated.View>

      {/* Stage: the illustration over a dithered glow of the accent. */}
      <Animated.View entering={rise(1)} style={{ height: 300, marginHorizontal: -24 }}>
        <Animated.View key={`art-${step}`} entering={enter} exiting={FadeOut.duration(180)}
          style={{ position: 'absolute', top: 0, right: 24, bottom: 0, left: 24 }}>
          <Illustration image={images[step]} label={current.imageAlt} />
        </Animated.View>
      </Animated.View>

      <Animated.View key={`copy-${step}`} entering={FadeInDown.duration(460).easing(easeOut)} style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <NumberText style={{ color: c.accentText, fontSize: 13, letterSpacing: 1 }}>{`0${step + 1} / 0${steps.length}`}</NumberText>
          <Text style={{ color: c.ink3, fontSize: 11, fontWeight: '700', letterSpacing: 1.4 }}>{current.caption}</Text>
        </View>
        <DisplayText accessibilityRole="header" style={typeScale.largeTitle}>{current.title}</DisplayText>
        <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 23 }}>{current.body}</Text>
      </Animated.View>

      <Animated.View entering={rise(3)} style={{ gap: 14 }}>
        <SegmentedBar value={(step + 1) / steps.length} segments={steps.length} height={6} gap={6}
          accessibilityLabel={`Step ${step + 1} of ${steps.length}`} />
        <PressScale accessibilityRole="button" haptic="soft" onPress={() => last ? go('/pets') : goTo(step + 1)}
          style={{ minHeight: 58, borderRadius: radius.pill, backgroundColor: c.inverse, flexDirection: 'row',
            alignItems: 'center', justifyContent: 'space-between', paddingLeft: 24, paddingRight: 7,
            boxShadow: dark ? `0px 0px 24px ${c.glowSoft}` : undefined }}>
          <Animated.Text key={nextLabel} entering={FadeIn.duration(200)}
            style={{ color: c.onInverse, fontSize: 16, fontFamily: fonts.bold }}>{nextLabel}</Animated.Text>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.onInverse,
            alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="arrow-right" size={19} color={c.inverse} />
          </View>
        </PressScale>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {step > 0 ? <PressScale accessibilityRole="button" onPress={() => goTo(step - 1)}
            style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 8 }}>
            <Feather name="arrow-left" size={16} color={c.ink} />
            <Text style={{ fontWeight: '700' }}>Back</Text>
          </PressScale> :
            <PressScale accessibilityRole="button" onPress={() => go('/')}
              style={{ minHeight: 44, justifyContent: 'center', paddingRight: 8 }}>
              <Text style={{ fontWeight: '700' }}>{Platform.OS === 'web' ? 'Explore as guest' : 'Sign in instead'}</Text>
            </PressScale>}
          {Platform.OS === 'web' && last && <PressScale accessibilityRole="button" onPress={() => go('/report')}
            style={{ minHeight: 44, justifyContent: 'center', paddingLeft: 8 }}>
            <Text style={{ color: c.danger, fontWeight: '700' }}>Report an animal</Text>
          </PressScale>}
        </View>
      </Animated.View>
    </View>
  </ScrollView>;
}
