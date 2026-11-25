import { StyleSheet, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { FadeInDown, FadeOutUp } from 'react-native-reanimated';
import { useTheme } from '../../../lib/appearance';
import { radius } from '../../../lib/theme';
import { PressScale, durations, easeOut } from '../../../components/motion';
import { NativeText as Text } from '../../../components/NativeTypography';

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
