import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

/** Original PawLink line-art dog, used only as a mascot—not as a pet listing photo. */
export function DogMascot({ size = 170 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 220 220" accessibilityLabel="PawLink dog mascot">
    <Ellipse cx="109" cy="204" rx="74" ry="8" fill="#172039" />
    <Path d="M56 83C40 62 20 62 18 77c-3 19 14 49 31 50l19-21M161 80c17-20 38-17 40-2 3 21-16 50-32 49l-18-23" fill="#2E5FB6" stroke="#172039" strokeWidth="4" strokeLinejoin="round" />
    <Path d="M58 85c1-34 21-56 53-56 34 0 55 24 55 57 0 43-20 83-56 83-34 0-54-38-52-84Z" fill="#FFFDF7" stroke="#172039" strokeWidth="4" />
    <Path d="M65 51c11-20 26-28 47-27M152 51c-6-10-16-18-26-22" fill="none" stroke="#172039" strokeWidth="4" strokeLinecap="round" />
    <Path d="M75 102c5-6 12-6 17 0M128 102c5-6 12-6 17 0" fill="none" stroke="#172039" strokeWidth="4" strokeLinecap="round" />
    <Circle cx="84" cy="104" r="3" fill="#172039" /><Circle cx="136" cy="104" r="3" fill="#172039" />
    <Path d="M97 126c6-6 20-6 26 0-2 8-8 12-13 12s-11-4-13-12Z" fill="#172039" />
    <Path d="M110 138v8m0 0c-7 8-16 7-21 1m21-1c7 8 16 7 21 1" fill="none" stroke="#172039" strokeWidth="3.5" strokeLinecap="round" />
    <Path d="M104 151c2 10 10 15 16 1" fill="#C43D36" stroke="#172039" strokeWidth="2.5" strokeLinecap="round" />
    <Path d="M74 162c-13 8-21 20-22 35m94-35c14 8 22 20 23 35" fill="none" stroke="#172039" strokeWidth="4" strokeLinecap="round" />
    <Path d="M78 164c17 14 47 15 65 0" fill="none" stroke="#FFD447" strokeWidth="12" strokeLinecap="round" />
    <Ellipse cx="74" cy="189" rx="21" ry="13" fill="#FFFDF7" stroke="#172039" strokeWidth="4" />
    <Ellipse cx="148" cy="189" rx="21" ry="13" fill="#FFFDF7" stroke="#172039" strokeWidth="4" />
  </Svg>;
}
