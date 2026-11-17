import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { useTheme } from '../lib/appearance';
import { mascotInk } from './DogMascot';

/**
 * Compact icon derived from PawLink's original dog mascot artwork. The disc
 * takes the theme accent, so the brand mark follows the color people pick.
 */
export function PawLinkMark({ size = 44 }: { size?: number }) {
  const { c } = useTheme();
  const { line, face, ear, tongue } = mascotInk;
  return <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="PawLink dog icon">
    <Circle cx="50" cy="48" r="44" fill={c.accent} />
    <Path d="M27 39C15 28 8 33 8 45c0 12 6 22 15 25l10-11M73 39c12-11 19-6 19 6 0 12-6 22-15 25L67 59" fill={ear} stroke={line} strokeWidth="3.4" strokeLinejoin="round" />
    <Path d="M27 43c1-23 9-34 23-34s22 11 23 34c1 20-7 37-23 38-16-1-24-18-23-38Z" fill={face} stroke={line} strokeWidth="3.4" />
    <Path d="M33 21c5-7 10-10 17-10m17 10c-5-7-10-10-17-10" fill="none" stroke={line} strokeWidth="3" strokeLinecap="round" />
    <Path d="M37 49c3-4 7-4 10 0m6 0c3-4 7-4 10 0" fill="none" stroke={line} strokeWidth="3" strokeLinecap="round" />
    <Circle cx="42" cy="50" r="2" fill={line} />
    <Circle cx="58" cy="50" r="2" fill={line} />
    <Path d="M43 60c3-3 11-3 14 0-1 5-4 7-7 7s-6-2-7-7Z" fill={line} />
    <Path d="M50 67v5m0 0c-4 4-8 4-12 0m12 0c4 4 8 4 12 0" fill="none" stroke={line} strokeWidth="2.7" strokeLinecap="round" />
    <Path d="M46 74c1 7 7 9 9 0Z" fill={tongue} stroke={line} strokeWidth="2" strokeLinejoin="round" />
    <Ellipse cx="33" cy="88" rx="12" ry="6" fill={face} stroke={line} strokeWidth="3" />
    <Ellipse cx="67" cy="88" rx="12" ry="6" fill={face} stroke={line} strokeWidth="3" />
    <Path d="M17 96h66" fill="none" stroke={line} strokeWidth="3" strokeLinecap="round" />
  </Svg>;
}
