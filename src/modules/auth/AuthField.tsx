import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '../../lib/appearance';
import { radius } from '../../lib/theme';
import { fonts } from '../../components/NativeTypography';
import { durations, haptics } from '../../components/motion';
import type { FeatherName } from '../../components/NativeUI';

export type GlowFieldProps = TextInputProps & {
  icon: FeatherName;
  /** Shows an eye button that reveals or hides a secure value. */
  onToggleSecure?: () => void;
};

/**
 * Rounded text field with an inline icon. While focused its outline lights in
 * the accent and a soft glow spreads around it.
 */
export function GlowField({ icon, secureTextEntry, onToggleSecure, onFocus, onBlur, style, ...props }: GlowFieldProps) {
  const { c, dark } = useTheme();
  const [focused, setFocused] = useState(false);
  const focus = useSharedValue(0);
  const idle = c.line;
  const lit = c.accent;
  const outline = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focus.value, [0, 1], [idle, lit]),
  }), [idle, lit]);
  const halo = useAnimatedStyle(() => ({ opacity: focus.value }));
  const setFocus = (value: boolean) => {
    setFocused(value);
    focus.value = withTiming(value ? 1 : 0, { duration: durations.short });
  };
  return <View>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
      borderRadius: radius.pill, boxShadow: `0px 0px 22px ${c.glowSoft}` }, halo]} />
    <Animated.View style={[{ minHeight: 56, borderWidth: 1, borderRadius: radius.pill, backgroundColor: c.surface,
      flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: onToggleSecure ? 6 : 18, gap: 12 }, outline]}>
      <Feather name={icon} size={18} color={focused ? c.ink : c.ink3} />
      <TextInput {...props} secureTextEntry={secureTextEntry}
        onFocus={event => { setFocus(true); onFocus?.(event); }}
        onBlur={event => { setFocus(false); onBlur?.(event); }}
        placeholderTextColor={c.ink3} selectionColor={c.accentText} cursorColor={c.accentText}
        keyboardAppearance={dark ? 'dark' : 'light'}
        style={[{ flex: 1, minHeight: 52, color: c.ink, fontSize: 15, fontFamily: fonts.medium, paddingVertical: 0 }, style]} />
      {!!onToggleSecure && <Pressable accessibilityRole="button"
        accessibilityLabel={secureTextEntry ? 'Show password' : 'Hide password'}
        onPress={() => { haptics.tap(); onToggleSecure(); }}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={secureTextEntry ? 'eye-off' : 'eye'} size={18} color={c.ink2} />
      </Pressable>}
    </Animated.View>
  </View>;
}
