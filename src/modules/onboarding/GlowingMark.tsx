import { View } from 'react-native';
import { PawLinkMark } from '../../components/PawLinkMark';
import { Glow } from '../../components/fx';

/**
 * The PawLink mark with an accent glow hugging its disc. The disc fills 88% of
 * the mark and sits slightly above center, so the glow box is sized and the
 * drawing offset to match: the light starts right at the disc's edge.
 */
export function GlowingMark({ size, radius = 36, pulse = true }: { size: number; radius?: number; pulse?: boolean }) {
  const disc = size * 0.88;
  return <Glow radius={radius} pulse={pulse} style={{ width: disc, height: disc, borderRadius: disc / 2 }}>
    <View style={{ position: 'absolute', left: -size * 0.06, top: -size * 0.04 }}>
      <PawLinkMark size={size} />
    </View>
  </Glow>;
}
