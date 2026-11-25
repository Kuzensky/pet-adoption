import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '../../../lib/appearance';
import { radius } from '../../../lib/theme';
import { PressScale, springs } from '../../../components/motion';
import { NativeText as Text } from '../../../components/NativeTypography';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Species filter values match `Pet['species']`; '' means every species. */
export const speciesOptions: { label: string; value: string; icon: IconName }[] = [
  { label: 'All', value: '', icon: 'paw' },
  { label: 'Dogs', value: 'dog', icon: 'dog' },
  { label: 'Cats', value: 'cat', icon: 'cat' },
  { label: 'Other', value: 'other', icon: 'rabbit' },
];

/**
 * Species chips with an animal glyph in a circle (Feather has no animals, so
 * this mirrors NativeUI's ChipGroup with MaterialCommunityIcons). The selected
 * pill slides between chips instead of jumping.
 */
export function SpeciesChips({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { c } = useTheme();
  const [frames, setFrames] = useState<Record<string, { x: number; width: number }>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const target = frames[value];
  useEffect(() => {
    if (!target) return;
    if (width.value === 0) {
      // First layout: place the pill without sweeping in from the left edge.
      x.value = target.x;
      width.value = target.width;
      return;
    }
    x.value = withSpring(target.x, springs.settle);
    width.value = withSpring(target.width, springs.settle);
  }, [target, x, width]);
  const indicator = useAnimatedStyle(() => ({ width: width.value, opacity: width.value ? 1 : 0, transform: [{ translateX: x.value }] }));
  const lifted = c.mode === 'dark' ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.line } : { boxShadow: c.raised };

  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginVertical: -16, flexGrow: 0 }}
    // Extra vertical room so the chip shadows aren't clipped by the scroller's edges.
    contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 20 }} accessibilityRole="radiogroup" accessibilityLabel="Pet type">
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {/* Static pills, then the sliding selection, then the labels on top. */}
      {speciesOptions.map(option => frames[option.value] && <View key={`bg-${option.label}`} pointerEvents="none"
        style={{ position: 'absolute', top: 0, bottom: 0, left: frames[option.value].x, width: frames[option.value].width,
          borderRadius: radius.pill, backgroundColor: c.surface, ...lifted }} />)}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill,
        backgroundColor: c.inverse, boxShadow: '0px 6px 14px rgba(46,95,182,0.22)' }, indicator]} />
      {speciesOptions.map(option => {
        const selected = option.value === value;
        return <PressScale key={option.label} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          accessibilityLabel={option.label} onPress={() => { if (!selected) onChange(option.value); }}
          onLayout={event => {
            const { x: left, width: w } = event.nativeEvent.layout;
            setFrames(previous => previous[option.value]?.x === left && previous[option.value]?.width === w
              ? previous : { ...previous, [option.value]: { x: left, width: w } });
          }}
          style={{ minHeight: 48, paddingLeft: 6, paddingRight: 18, borderRadius: radius.pill,
            flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
            backgroundColor: selected ? c.onInverse : c.surface2 }}>
            <MaterialCommunityIcons name={option.icon} size={19} color={selected ? c.inverse : c.ink} />
          </View>
          <Text style={{ color: selected ? c.onInverse : c.ink, fontSize: 14, fontWeight: '700' }}>{option.label}</Text>
        </PressScale>;
      })}
    </View>
  </ScrollView>;
}
