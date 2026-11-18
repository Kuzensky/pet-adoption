import { useEffect, useId, useState, type ReactNode } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTheme } from '../../../lib/appearance';
import { radius } from '../../../lib/theme';
import { PressScale, durations, springs } from '../../../components/motion';
import { NativeText as Text, fonts } from '../../../components/NativeTypography';
import { Surface } from '../../../components/NativeUI';
import { SegmentedBar, StatNumber } from '../../../components/fx';

/** Themed text field: label, required mark, focus glow, and an inline error. */
export function ApplyField({ label, error, required, multiline, ...props }: TextInputProps & {
  label: string; error?: string; required?: boolean;
}) {
  const { c } = useTheme();
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  const [focused, setFocused] = useState(false);
  const glow = useSharedValue(0);
  useEffect(() => { glow.value = withTiming(focused ? 1 : 0, { duration: durations.short }); }, [focused, glow]);
  const ring = useAnimatedStyle(() => ({ opacity: glow.value }));
  return <View style={{ gap: 8 }}>
    <Text style={{ fontSize: 14, fontWeight: '700' }}>
      {label}
      {!!required && <Text style={{ color: c.danger }} aria-hidden>{' *'}</Text>}
    </Text>
    <View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -1, right: -1, bottom: -1, left: -1,
        borderRadius: radius.lg + 1, borderWidth: 1, borderColor: c.lineStrong, boxShadow: `0px 0px 18px ${c.glowSoft}` }, ring]} />
      <TextInput
        // The accessible name stays exactly the visible label; `required` is
        // conveyed by aria-required and the asterisk, never by renaming.
        accessibilityLabel={label}
        aria-required={required}
        aria-describedby={errorId}
        placeholderTextColor={c.ink3}
        selectionColor={c.accent}
        keyboardAppearance={c.mode}
        multiline={multiline}
        {...props}
        onFocus={event => { setFocused(true); props.onFocus?.(event); }}
        onBlur={event => { setFocused(false); props.onBlur?.(event); }}
        style={[{ minHeight: 52, borderRadius: radius.lg, backgroundColor: error ? c.dangerSoft : c.surface2,
          borderWidth: 1, borderColor: error ? c.danger : 'transparent', paddingHorizontal: 16, paddingVertical: 14,
          color: c.ink, fontSize: 15, lineHeight: 21, fontFamily: fonts.regular },
          multiline && { minHeight: 116, textAlignVertical: 'top' }, props.style]}
      />
    </View>
    {!!error && <View nativeID={errorId} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
      <Feather name="alert-circle" size={14} color={c.danger} />
      <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: 12, lineHeight: 18, flexShrink: 1 }}>{error}</Text>
    </View>}
  </View>;
}

/** ApplyField bound to react-hook-form. */
export function ApplyFormField<T extends FieldValues>({ control, name, ...props }:
  { control: Control<T>; name: Path<T> } & React.ComponentProps<typeof ApplyField>) {
  return <Controller control={control} name={name} render={({ field, fieldState }) =>
    <ApplyField {...props} value={String(field.value ?? '')} onChangeText={field.onChange}
      onBlur={field.onBlur} error={fieldState.error?.message} />} />;
}

/** Checkbox row; the box pops when it turns on. */
export function ConsentCheck({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  const { c } = useTheme();
  const pop = useSharedValue(1);
  const box = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  // The visible label is the whole accessible name, so the check icon's glyph is never read aloud.
  return <PressScale accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked }} aria-checked={checked} scaleTo={0.98}
    onPress={() => {
      if (!checked) pop.value = withSequence(withTiming(0.82, { duration: 90 }), withSpring(1, springs.release));
      onChange(!checked);
    }}
    style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14, minHeight: 44, paddingVertical: 8 }}>
    <Animated.View style={[{ width: 26, height: 26, borderRadius: 9, marginTop: 1, alignItems: 'center', justifyContent: 'center',
      borderWidth: checked ? 0 : 1.5, borderColor: c.lineStrong, backgroundColor: checked ? c.inverse : c.surface2,
      boxShadow: checked ? `0px 0px 14px ${c.glowSoft}` : undefined }, box]}>
      {checked && <Feather name="check" size={16} color={c.onInverse} />}
    </Animated.View>
    <Text style={{ flex: 1, color: c.ink2, fontSize: 14, lineHeight: 21 }}>{label}</Text>
  </PressScale>;
}

/** Inline notice: an icon and a short message on a quiet fill. */
export function NoticeRow({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' }) {
  const { c } = useTheme();
  const error = tone === 'error';
  return <View accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite"
    style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderRadius: radius.xl,
      backgroundColor: error ? c.dangerSoft : c.surface2 }}>
    <Feather name={error ? 'alert-circle' : 'lock'} size={17} color={error ? c.danger : c.ink2} style={{ marginTop: 1 }} />
    <Text style={{ flex: 1, color: error ? c.ink : c.ink2, fontSize: 14, lineHeight: 21 }}>{children}</Text>
  </View>;
}

/**
 * How much of the application is ready to send: each answer counts once it
 * passes its own validation rule, so the meter never runs ahead of the form.
 */
export function ApplyProgress({ ready, total }: { ready: number; total: number }) {
  const { c } = useTheme();
  const percent = Math.round((ready / total) * 100);
  return <Surface glow={ready === total} style={{ gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ gap: 2, flexShrink: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700' }}>Your application</Text>
        <Text style={{ color: c.ink2, fontSize: 13 }}>{ready} of {total} answers ready</Text>
      </View>
      <StatNumber value={percent} suffix="%" size={28} glow={ready === total} duration={600}
        accessibilityLabel={`${percent} percent ready`} />
    </View>
    <SegmentedBar value={ready / total} segments={total * 4} height={22} gap={3}
      accessibilityLabel={`${ready} of ${total} answers ready`} />
  </Surface>;
}
