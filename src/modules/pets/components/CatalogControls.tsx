import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { FadeInDown, FadeOutUp, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '../../../lib/appearance';
import { radius } from '../../../lib/theme';
import { PressScale, durations, easeOut } from '../../../components/motion';
import { NativeText as Text, fonts } from '../../../components/NativeTypography';

/** Search field as a pill: icon well, input, clear button, and a soft glow while focused. */
export function SearchPill({ value, onChangeText }: { value: string; onChangeText: (value: string) => void }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  const glow = useSharedValue(0);
  useEffect(() => { glow.value = withTiming(focused ? 1 : 0, { duration: durations.short }); }, [focused, glow]);
  const ring = useAnimatedStyle(() => ({ opacity: glow.value }));
  return <View style={{ minHeight: 56, borderRadius: radius.pill, backgroundColor: c.surface, flexDirection: 'row',
    alignItems: 'center', gap: 10, paddingLeft: 8, paddingRight: 8,
    ...(c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
    {/* Focus ring: fades in around the pill instead of snapping on. */}
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -1, right: -1, bottom: -1, left: -1,
      borderRadius: radius.pill, borderWidth: 1, borderColor: c.lineStrong, boxShadow: `0px 0px 22px ${c.glowSoft}` }, ring]} />
    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Feather name="search" size={18} color={c.ink} />
    </View>
    <TextInput accessibilityLabel="Search pets" placeholder="Search pets" placeholderTextColor={c.ink3}
      value={value} onChangeText={onChangeText} returnKeyType="search" selectionColor={c.accent}
      keyboardAppearance={c.mode} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ flex: 1, minHeight: 50, color: c.ink, fontSize: 15, fontFamily: fonts.regular }} />
    {!!value && <Animated.View entering={FadeInDown.duration(durations.short).easing(easeOut)}>
      <PressScale accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={4} scaleTo={0.88}
        onPress={() => onChangeText('')} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.surface2,
          alignItems: 'center', justifyContent: 'center' }}>
        <Feather name="x" size={16} color={c.ink} />
      </PressScale>
    </Animated.View>}
  </View>;
}

/** Toggles the filter panel; shows how many extra filters are on. */
export function FiltersButton({ expanded, active, onPress }: { expanded: boolean; active: number; onPress: () => void }) {
  const { c } = useTheme();
  return <PressScale accessibilityRole="button" accessibilityLabel={active ? `Filters, ${active} on` : 'Filters'}
    accessibilityState={{ expanded }} onPress={onPress}
    style={{ minHeight: 44, borderRadius: radius.pill, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8,
      backgroundColor: expanded ? c.inverse : c.surface,
      ...(expanded ? { boxShadow: `0px 0px 20px ${c.glowSoft}` } : c.mode === 'dark'
        ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
    <Feather name="sliders" size={16} color={expanded ? c.onInverse : c.ink} />
    <Text style={{ color: expanded ? c.onInverse : c.ink, fontSize: 14, fontWeight: '700' }}>Filters</Text>
    {active > 0 && <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5,
      backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: c.accentInk, fontSize: 11, fontWeight: '700' }}>{active}</Text>
    </View>}
  </PressScale>;
}

export type FilterGroup = { key: string; label: string; values: string[] };

const optionLabel = (value: string) => {
  if (value === 'in_care') return 'Available';
  const words = value.replaceAll('_', ' ');
  return words[0].toUpperCase() + words.slice(1);
};

/** The extra filters (age, size, sex, availability) as single-choice chip rows. */
export function FilterPanel({ groups, values, onSelect }: {
  groups: FilterGroup[]; values: Record<string, string>; onSelect: (key: string, value: string) => void;
}) {
  const { c } = useTheme();
  return <Animated.View entering={FadeInDown.duration(durations.base).easing(easeOut)} exiting={FadeOutUp.duration(durations.short)}
    style={{ gap: 18, padding: 18, borderRadius: 28, backgroundColor: c.surface,
      ...(c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised }) }}>
    {groups.map(group => <View key={group.key} style={{ gap: 10 }}>
      <Text style={{ color: c.ink2, fontSize: 13, fontWeight: '700' }}>{group.label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={group.label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {['', ...group.values].map(value => {
          const selected = (values[group.key] || '') === value;
          return <PressScale key={value || 'any'} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            onPress={() => { if (!selected) onSelect(group.key, value); }}
            style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: 'center',
              backgroundColor: selected ? c.inverse : c.surface2 }}>
            <Text style={{ color: selected ? c.onInverse : c.ink, fontSize: 14, fontWeight: selected ? '800' : '600' }}>
              {value ? optionLabel(value) : 'Any'}
            </Text>
          </PressScale>;
        })}
      </View>
    </View>)}
  </Animated.View>;
}
