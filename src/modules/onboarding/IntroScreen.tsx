import { useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PawLinkMark } from '../../components/PawLinkMark';
import { NativeText as Text } from '../../components/NativeTypography';
import { nativeColors } from '../../components/NativeUI';
import { useLayout } from '../../lib/theme';
import { useAuth } from '../auth/provider';
import { destinationAfterIntro } from './flow';
import { useOnboarding } from './state';

export default function IntroScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { reduceMotion } = useLayout();
  const { ready, complete } = useOnboarding();
  const { user, loading } = useAuth();
  const [animationDone, setAnimationDone] = useState(false);
  const entered = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) entered.setValue(1);
    else Animated.spring(entered, { toValue: 1, tension: 65, friction: 7, useNativeDriver: true }).start();
    const timer = setTimeout(() => setAnimationDone(true), reduceMotion ? 450 : 1800);
    return () => clearTimeout(timer);
  }, [entered, reduceMotion]);

  useEffect(() => {
    if (!animationDone || !ready || loading) return;
    const destination = destinationAfterIntro(complete, !!user);
    if (destination === '/auth') router.replace({ pathname: '/auth', params: { next: '/', welcome: '1' } });
    else router.replace(destination);
  }, [animationDone, ready, loading, complete, user, router]);

  return <View style={{ flex: 1, backgroundColor: '#FFFFFF', paddingTop: insets.top,
    paddingBottom: Math.max(insets.bottom, 18), paddingHorizontal: 24, justifyContent: 'center', alignItems: 'center' }}>
    <Animated.View style={{ width: 242, height: 242, borderRadius: 121, borderWidth: 2,
      borderColor: nativeColors.softBlue, alignItems: 'center', justifyContent: 'center',
      opacity: entered, transform: [{ scale: entered.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }] }}>
      <Animated.View style={{ transform: [
        { translateY: entered.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) },
        { rotate: entered.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '0deg'] }) },
      ] }}><PawLinkMark size={174} /></Animated.View>
    </Animated.View>
    <Animated.View style={{ alignItems: 'center', gap: 9, marginTop: 26, opacity: entered,
      transform: [{ translateY: entered.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
      <Text style={{ color: '#111111', fontFamily: 'BricolageGrotesque_800ExtraBold', fontSize: 36, letterSpacing: -1 }}>PawLink</Text>
      <Text style={{ color: nativeColors.secondary, fontSize: 14, textAlign: 'center' }}>Good homes start with good introductions.</Text>
    </Animated.View>
    <View style={{ position: 'absolute', bottom: Math.max(insets.bottom + 20, 30), flexDirection: 'row', gap: 6 }}>
      <View style={{ width: 20, height: 5, borderRadius: 3, backgroundColor: nativeColors.blue }} />
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: nativeColors.yellow }} />
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: nativeColors.red }} />
    </View>
  </View>;
}
