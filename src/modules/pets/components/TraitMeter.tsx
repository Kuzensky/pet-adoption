import { View } from 'react-native';
import { useTheme } from '../../../lib/appearance';
import { NativeText as Text } from '../../../components/NativeTypography';
import { SegmentedBar } from '../../../components/fx';

/**
 * A chunky segmented meter for an ordered trait (life stage, size): one
 * segment per step, lit up to the pet's step, with the step names beneath.
 */
export function TraitMeter({ label, steps, index, delay = 0 }: {
  label: string; steps: string[]; index: number; delay?: number;
}) {
  const { c } = useTheme();
  const known = index >= 0;
  return <View style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ color: c.ink2, fontSize: 13, fontWeight: '700' }}>{label}</Text>
      <Text style={{ fontSize: 14, fontWeight: '700' }}>{known ? steps[index] : 'Unknown'}</Text>
    </View>
    <SegmentedBar value={known ? (index + 1) / steps.length : 0} segments={steps.length} height={12} gap={5} delay={delay}
      accessibilityLabel={known ? `${label}: ${steps[index]}, ${index + 1} of ${steps.length}` : `${label}: unknown`} />
    <View style={{ flexDirection: 'row', gap: 5 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {steps.map((step, i) => <Text key={step} numberOfLines={1} style={{ flex: 1, color: i === index ? c.ink : c.ink2,
        fontSize: 11, fontWeight: i === index ? '800' : '600' }}>{step}</Text>)}
    </View>
  </View>;
}
