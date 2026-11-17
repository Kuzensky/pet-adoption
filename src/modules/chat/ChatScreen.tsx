import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  FadeInDown,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { NativeTitle } from '../../components/NativeUI';
import { NativeText as Text, fonts } from '../../components/NativeTypography';
import { DogMascot } from '../../components/DogMascot';
import { PressScale, durations, reflow, rise, springs, usePulse } from '../../components/motion';
import { EdgeBlur, Glass } from '../../components/glass';
import { AppIcon } from '../../components/AppIcon';
import { useTheme } from '../../lib/appearance';
import type { Palette } from '../../lib/theme';

type Message = { id: string; from: 'shelter' | 'me'; text: string };

// Sample conversation. There is no chat backend yet, so sent messages stay on this device.
const starter: Message[] = [
  { id: 's1', from: 'shelter', text: 'Hi! Thanks for visiting PawLink.' },
  { id: 's2', from: 'shelter', text: 'Ask us about a pet, a visit, or how adoption works.' },
];

/** Card edge: a hairline on dark canvases, a soft drop on light ones. */
const chrome = (c: Palette): ViewStyle => c.mode === 'dark'
  ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }
  : { boxShadow: c.raised };

/** Who you're talking to: the mascot in a glowing ring, with a breathing dot. */
function ShelterIdentity() {
  const { c } = useTheme();
  const pulse = usePulse(true, 1600);
  const halo = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 1.1 }] }));
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingRight: 18,
    borderRadius: 28, backgroundColor: c.surface, overflow: 'hidden' }, chrome(c)]}>
    <View style={{ width: 56, height: 56 }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, borderColor: c.accent,
        backgroundColor: c.surface2, boxShadow: `0px 0px 18px ${c.glow}`, alignItems: 'center', justifyContent: 'flex-end',
        overflow: 'hidden' }}>
        <DogMascot size={50} />
      </View>
      {/* Decorative: the honesty label below says this is a sample chat. */}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', right: 0, bottom: 0, width: 16, height: 16, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: c.accent }, halo]} />
        <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: c.accent, borderWidth: 2.5, borderColor: c.surface,
          boxShadow: `0px 0px 10px ${c.glow}` }} />
      </View>
    </View>
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ fontSize: 16, fontWeight: '700' }}>Shelter team</Text>
      <Text style={{ color: c.ink2, fontSize: 12 }}>Sample chat · stays on this device</Text>
    </View>
  </View>;
}

function Bubble({ message, index }: { message: Message; index: number }) {
  const { c } = useTheme();
  const mine = message.from === 'me';
  return <Animated.View
    // The opening messages arrive one after another; new ones spring up from the composer.
    entering={mine ? FadeInDown.springify(320).dampingRatio(1) : rise(index, { delay: 140, step: 120 })}
    layout={reflow}
    style={[{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '78%', borderRadius: 22,
      borderBottomRightRadius: mine ? 6 : 22, borderBottomLeftRadius: mine ? 22 : 6, paddingHorizontal: 16, paddingVertical: 11,
      backgroundColor: mine ? c.inverse : c.surface },
    mine ? c.mode === 'dark' ? { boxShadow: `0px 0px 22px ${c.glowSoft}` } : null : chrome(c)]}>
    <Text style={{ color: mine ? c.onInverse : c.ink, fontSize: 15, lineHeight: 21 }}>{message.text}</Text>
  </Animated.View>;
}

/** Round send control that lights up in the accent once there is something to send. */
function SendButton({ ready, onPress }: { ready: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const on = useSharedValue(ready ? 1 : 0);
  const pop = useSharedValue(ready ? 1 : 0.88);
  useEffect(() => {
    on.value = withTiming(ready ? 1 : 0, { duration: durations.short });
    pop.value = withSpring(ready ? 1 : 0.88, springs.release);
  }, [ready, on, pop]);
  const fill = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [c.surface2, c.accent]),
    transform: [{ scale: pop.value }],
  }));
  const glow = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ scale: pop.value }] }));
  return <PressScale accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{ disabled: !ready }}
    disabled={!ready} onPress={onPress} haptic="soft" scaleTo={0.86} hitSlop={4} style={{ width: 46, height: 46 }}>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, width: 46, height: 46, borderRadius: 23,
      backgroundColor: c.accent, boxShadow: `0px 0px 22px ${c.glow}` }, glow]} />
    <Animated.View style={[{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }, fill]}>
      <AppIcon name="arrow-up" size={20} color={ready ? c.accentInk : c.ink2} />
    </Animated.View>
  </PressScale>;
}

export default function ChatScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const [messages, setMessages] = useState(starter);
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const ready = draft.trim().length > 0;
  // Clears the floating navigation bar below the composer.
  const composerBottom = Platform.OS === 'ios' ? Math.max(insets.bottom, 12) + 76 : 88;
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setMessages(list => [...list, { id: String(Date.now()), from: 'me', text }]);
    setDraft('');
    requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
  };

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={{ paddingTop: Platform.OS === 'ios' ? insets.top + 12 : 16, paddingHorizontal: 20, gap: 16 }}>
      <Animated.View entering={rise(0)}><NativeTitle title="Chat" /></Animated.View>
      <Animated.View entering={rise(1)}><ShelterIdentity /></Animated.View>
    </View>

    {/* Messages scroll under soft blurs at both ends; the composer floats over
        them as Liquid Glass, above the navigation bar. */}
    <View style={{ flex: 1 }}>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: composerBottom + 84, gap: 8 }}
        keyboardDismissMode="interactive" indicatorStyle={c.mode === 'dark' ? 'white' : 'black'}
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {messages.map((message, index) => <Bubble key={message.id} message={message} index={index} />)}
      </ScrollView>
      <EdgeBlur edge="top" height={30} dim={0.9} />
      <EdgeBlur edge="bottom" height={composerBottom + 96} />
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 20, right: 20, bottom: composerBottom }}>
        {/* Delayed so the glass forms after the tab's cross-fade. */}
        <Glass delay={400} style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 58, borderRadius: 29,
          paddingLeft: 20, paddingRight: 6 }, focused ? { borderColor: c.lineStrong } : null]}>
          <TextInput accessibilityLabel="Message" placeholder="Message" placeholderTextColor={c.ink2}
            value={draft} onChangeText={setDraft} onSubmitEditing={send} returnKeyType="send"
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            selectionColor={c.accent} cursorColor={c.accent} keyboardAppearance={c.mode}
            style={{ flex: 1, minHeight: 50, color: c.ink, fontSize: 15, fontFamily: fonts.regular }} />
          <SendButton ready={ready} onPress={send} />
        </Glass>
      </View>
    </View>
  </KeyboardAvoidingView>;
}
