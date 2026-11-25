import { useTheme } from '../lib/appearance';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';

/**
 * The PawLink logo: a dog-shaped house (brown ears for the roof, a wagging
 * tail) with a cat peeking out of the doorway. Same artwork as
 * assets/brand/pawlink-logo.svg.
 */
export function PawLinkMark({ size = 44, variant = 'line' }: { size?: number; variant?: 'line' | 'color' }) {
  const { c } = useTheme();
  // Line art: ink outlines on white, with eyes and noses filled in.
  const line = variant === 'line';
  const ink = line ? c.ink : '#3A1C10';
  const paint = (color: string) => (line ? c.surface : color);
  return <Svg width={size} height={size * 0.95} viewBox="0 0 200 190" accessibilityLabel="PawLink logo">
    <Defs>
      <LinearGradient id="plBody" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FBD27A" /><Stop offset="1" stopColor="#F2B24E" /></LinearGradient>
      <LinearGradient id="plCat" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F49A3C" /><Stop offset="1" stopColor="#E07B25" /></LinearGradient>
    </Defs>
    <Path d="M44 150 C26 140 22 112 30 96" fill="none" stroke={ink} strokeWidth={16} strokeLinecap="round" />
    <Path d="M44 150 C26 140 22 112 30 96" fill="none" stroke={paint('#F2B24E')} strokeWidth={7} strokeLinecap="round" />
    <Path d="M48 86 L100 40 L152 86 V164 a12 12 0 0 1 -12 12 H60 a12 12 0 0 1 -12 -12 Z" fill={line ? c.surface : 'url(#plBody)'} stroke={ink} strokeWidth={7} strokeLinejoin="round" />
    <Path d="M14 104 C10 70 52 22 100 20 C148 22 190 70 186 104 C184 116 170 116 164 104 C150 74 128 54 100 52 C72 54 50 74 36 104 C30 116 16 116 14 104 Z" fill={paint('#4A2414')} stroke={ink} strokeWidth={5} strokeLinejoin="round" />
    <Path d="M60 46 C74 34 88 30 100 30" fill="none" stroke={line ? 'none' : '#7A4A33'} strokeWidth={5} strokeLinecap="round" opacity={0.6} />
    <Circle cx="82" cy="84" r="7" fill={ink} />
    <Circle cx="118" cy="84" r="7" fill={ink} />
    <Ellipse cx="100" cy="105" rx="16" ry="10" fill={ink} />
    <Ellipse cx="94" cy="102" rx="5" ry="2.5" fill={line ? 'none' : '#FFFFFF'} opacity={0.45} />
    <Path d="M68 176 C62 150 66 136 74 128 L71 115 L91 128 C97 127 103 127 109 128 L129 115 L126 130 C134 136 138 150 132 176 Z" fill={line ? c.surface : 'url(#plCat)'} stroke={ink} strokeWidth={6} strokeLinejoin="round" />
    <Path d="M76 123 L78 131 L86 128 Z M124 123 L122 131 L114 128 Z" fill={line ? 'none' : '#F9C9A0'} />
    <Ellipse cx="100" cy="160" rx="16" ry="11" fill={line ? 'none' : '#FBE3C4'} />
    <Circle cx="88" cy="143" r="5" fill={ink} />
    <Circle cx="112" cy="143" r="5" fill={ink} />
    <Path d="M95 153 h10 l-5 5 Z" fill={ink} />
    <Path d="M100 158 v3 M100 161 c-3 4 -8 4 -10 0 M100 161 c3 4 8 4 10 0" fill="none" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
    <Path d="M70 150 h10 M70 157 l10 -2 M130 150 h-10 M130 157 l-10 -2" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
  </Svg>;
}
