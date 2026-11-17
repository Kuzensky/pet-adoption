import { useEffect, useId, useState, type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTheme } from '../../lib/appearance';
import { withAlpha } from '../../lib/theme';
import { PressScale, durations, fade, springs } from '../../components/motion';
import { NativeText as Text, NumberText, fonts, typeScale } from '../../components/NativeTypography';
import { Surface } from '../../components/NativeUI';

/**
 * Themed form controls for the native report and volunteer screens. They keep
 * the legacy ui.tsx contracts (visible label = accessible name, `required` as
 * an asterisk, hint and error text) on the monochrome surfaces.
 */

type FieldProps = TextInputProps & { label: string; error?: string; hint?: string; required?: boolean };

/** Text field whose focus ring glows in the accent; errors tint it red. */
export function NativeField({ label, error, hint, required, multiline, style, onFocus, onBlur, ...props }: FieldProps) {
  const { c } = useTheme();
  const id = useId();
  const [focused, setFocused] = useState(false);
  const focus = useSharedValue(0);
  useEffect(() => {
    focus.value = withTiming(focused ? 1 : 0, { duration: durations.short });
  }, [focused, focus]);
  const ring = useAnimatedStyle(() => ({ opacity: focus.value }));
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const ringColor = error ? c.danger : c.accent;
  return <View style={{ gap: 6 }}>
    <Text style={{ color: c.ink2, fontSize: 13, fontWeight: '700' }}>
      {label}
      {!!required && <Text style={{ color: c.danger }} aria-hidden={true}>{' *'}</Text>}
    </Text>
    <View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -1, right: -1, bottom: -1, left: -1,
        borderRadius: 19, borderWidth: 1.5, borderColor: ringColor, backgroundColor: c.surface2,
        boxShadow: `0px 0px 18px ${error ? withAlpha(c.danger, 0.3) : c.glowSoft}` }, ring]} />
      <TextInput
        // The accessible name stays exactly the visible label; `required` is
        // conveyed by aria-required and the asterisk, never by renaming.
        accessibilityLabel={label}
        aria-required={required}
        aria-describedby={describedBy}
        placeholderTextColor={c.ink3}
        selectionColor={c.accent}
        cursorColor={c.accent}
        keyboardAppearance={c.mode}
        multiline={multiline}
        {...props}
        onFocus={event => { setFocused(true); onFocus?.(event); }}
        onBlur={event => { setFocused(false); onBlur?.(event); }}
        style={[{ minHeight: 54, borderRadius: 18, backgroundColor: error ? c.dangerSoft : c.surface2,
          borderWidth: StyleSheet.hairlineWidth, borderColor: error ? c.danger : c.line,
          paddingHorizontal: 16, paddingVertical: 14, color: c.ink, fontSize: 15, fontFamily: fonts.regular },
        multiline && { minHeight: 116, textAlignVertical: 'top', paddingTop: 14 }, style]}
      />
    </View>
    {!!hint && <Text nativeID={hintId} style={{ color: c.ink2, fontSize: 12, lineHeight: 18 }}>{hint}</Text>}
    {!!error && <Animated.View entering={FadeInDown.duration(durations.short)} nativeID={errorId}
      style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
      <Feather name="alert-circle" size={14} color={c.danger} />
      <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: 12, lineHeight: 18, flexShrink: 1 }}>{error}</Text>
    </Animated.View>}
  </View>;
}

/** NativeField bound to react-hook-form; shows the field's validation message. */
export function NativeFormField<T extends FieldValues>({ control, name, ...props }:
  { control: Control<T>; name: Path<T> } & ComponentProps<typeof NativeField>) {
  return <Controller control={control} name={name} render={({ field, fieldState }) => <NativeField
    {...props}
    value={String(field.value ?? '')}
    onChangeText={field.onChange}
    onBlur={field.onBlur}
    error={fieldState.error?.message} />} />;
}

/** Checkbox whose mark pops in on a spring and glows when checked. */
export function ConsentCheck({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  const { c } = useTheme();
  const on = useSharedValue(checked ? 1 : 0);
  useEffect(() => {
    on.value = withSpring(checked ? 1 : 0, springs.release);
  }, [checked, on]);
  const mark = useAnimatedStyle(() => ({ opacity: Math.min(1, on.value), transform: [{ scale: 0.55 + 0.45 * on.value }] }));
  return <PressScale accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label}
    onPress={() => onChange(!checked)} scaleTo={0.98}
    style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44, paddingVertical: 8 }}>
    <View style={{ width: 26, height: 26, borderRadius: 9, marginTop: 1, borderWidth: 1.5, borderColor: c.lineStrong,
      backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', top: -1.5, right: -1.5, bottom: -1.5, left: -1.5, borderRadius: 9,
        backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px 14px ${c.glow}` }, mark]}>
        <Feather name="check" size={16} color={c.accentInk} />
      </Animated.View>
    </View>
    <Text style={{ flex: 1, fontSize: 14, lineHeight: 21 }}>{label}</Text>
  </PressScale>;
}

type NoticeTone = 'info' | 'attention' | 'error' | 'success';

/** Inline message on a tinted well. Errors are announced as alerts. */
export function FormNotice({ children, tone = 'info' }: { children: ReactNode; tone?: NoticeTone }) {
  const { c } = useTheme();
  const look: Record<NoticeTone, { bg: string; fg: string; icon: ComponentProps<typeof Feather>['name']; iconColor: string }> = {
    info: { bg: c.surface2, fg: c.ink, icon: 'info', iconColor: c.ink2 },
    attention: { bg: c.accentSoft, fg: c.ink, icon: 'alert-triangle', iconColor: c.accentText },
    error: { bg: c.dangerSoft, fg: c.danger, icon: 'alert-circle', iconColor: c.danger },
    success: { bg: c.accentSoft, fg: c.ink, icon: 'check-circle', iconColor: c.accentText },
  };
  const { bg, fg, icon, iconColor } = look[tone];
  return <Animated.View entering={fade()} accessibilityRole={tone === 'error' ? 'alert' : undefined}
    accessibilityLiveRegion="polite"
    style={{ backgroundColor: bg, borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
    <Feather name={icon} size={18} color={iconColor} style={{ marginTop: 1 }} />
    <Text style={{ flex: 1, color: fg, fontSize: 14, lineHeight: 21 }}>{children}</Text>
  </Animated.View>;
}

/** Numbered form section on a card. The number is decorative. */
export function FormSection({ index, title, children }: { index: number; title: string; children: ReactNode }) {
  const { c } = useTheme();
  return <Surface style={{ gap: 16, padding: 20 }}>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
      <NumberText accessibilityElementsHidden importantForAccessibility="no" style={{ color: c.ink3, fontSize: 13 }}>
        {String(index).padStart(2, '0')}
      </NumberText>
      <Text accessibilityRole="header" style={[typeScale.headline, { flex: 1 }]}>{title}</Text>
    </View>
    {children}
  </Surface>;
}

const ROW = 56;
const GAP = 6;
const INSET = 6;

/** Rising bars, one more lit per level: a tiny meter of how urgent an option is. */
function LevelMeter({ level, of, selected }: { level: number; of: number; selected: boolean }) {
  const { c } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, width: 26, height: 20 }}>
    {Array.from({ length: of }, (_, i) => <View key={i} style={{ width: 5, height: 8 + i * 6, borderRadius: 3,
      backgroundColor: i < level ? selected ? c.onInverse : c.ink : selected ? withAlpha(c.onInverse, 0.25) : c.surface3 }} />)}
  </View>;
}

/**
 * Single choice laid out as stacked rows. The selected pill slides between
 * rows on a spring and glows softly.
 */
export function LevelChoice<T extends string>({ label, options, value, onChange }: {
  label: string; options: { label: string; value: T }[]; value: T; onChange: (value: T) => void;
}) {
  const { c } = useTheme();
  const index = Math.max(0, options.findIndex(option => option.value === value));
  const y = useSharedValue(index * (ROW + GAP));
  useEffect(() => {
    y.value = withSpring(index * (ROW + GAP), springs.settle);
  }, [index, y]);
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <View style={{ gap: 8 }}>
    <Text style={{ color: c.ink2, fontSize: 13, fontWeight: '700' }}>{label}</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel={label}
      style={{ gap: GAP, padding: INSET, borderRadius: 24, backgroundColor: c.surface2 }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: INSET, right: INSET, top: INSET, height: ROW,
        borderRadius: 18, backgroundColor: c.inverse, boxShadow: `0px 0px 22px ${c.glowSoft}` }, indicator]} />
      {options.map((option, i) => {
        const selected = i === index;
        return <PressScale key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          accessibilityLabel={option.label} onPress={() => onChange(option.value)} scaleTo={0.98}
          style={{ height: ROW, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16 }}>
          <LevelMeter level={i + 1} of={options.length} selected={selected} />
          <Text style={{ flex: 1, color: selected ? c.onInverse : c.ink, fontSize: 15, fontWeight: selected ? '700' : '500' }}>
            {option.label}
          </Text>
          {selected && <Animated.View entering={fade()}><Feather name="check" size={18} color={c.onInverse} /></Animated.View>}
        </PressScale>;
      })}
    </View>
  </View>;
}
