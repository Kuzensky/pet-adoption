import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import MaskedView from '@react-native-masked-view/masked-view';
import { useTheme } from '../lib/appearance';
import { withAlpha } from '../lib/theme';

/**
 * True on iOS 26+, where `GlassView` renders Apple's Liquid Glass. The API
 * check comes first: some iOS 26 betas lack it and would crash.
 */
export const liquidGlass = (() => {
  if (Platform.OS !== 'ios') return false;
  try {
    return isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  } catch {
    return false;
  }
})();

/** Follows the Reduce Transparency accessibility setting; glass and blur turn solid when it's on. */
export function useReduceTransparency() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceTransparencyEnabled().then(value => { if (alive) setReduce(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduce);
    return () => {
      alive = false;
      subscription?.remove();
    };
  }, []);
  return reduce;
}

export type GlassProps = {
  children?: ReactNode;
  /** Shape comes from borderRadius here, like any view. */
  style?: StyleProp<ViewStyle>;
  /** Native touch response (the glass flexes under a finger). Use for buttons. */
  interactive?: boolean;
  /** Tints the glass, e.g. an accent for a primary control. */
  tint?: string;
  /**
   * Milliseconds before the glass materializes. Liquid Glass stops rendering
   * if any parent starts at opacity 0, so glass inside a fade-in entrance must
   * appear after the entrance ends. Default 0 (immediately).
   */
  delay?: number;
};

/**
 * Apple Liquid Glass for the controls layer: navigation, floating bars and
 * buttons over content. Below iOS 26, and on Android, it falls back to a
 * frosted blur; with Reduce Transparency it becomes a solid surface.
 */
export function Glass({ children, style, interactive = false, tint, delay = 0 }: GlassProps) {
  const { c, dark } = useTheme();
  const reduce = useReduceTransparency();
  const [ready, setReady] = useState(delay === 0);
  useEffect(() => {
    if (delay === 0) return;
    const timer = setTimeout(() => setReady(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  if (liquidGlass && !reduce) {
    return <GlassView style={style} isInteractive={interactive} tintColor={tint} colorScheme={dark ? 'dark' : 'light'}
      glassEffectStyle={ready ? { style: 'regular', animate: delay > 0, animationDuration: 0.35 } : 'none'}>
      {children}
    </GlassView>;
  }
  const frosted = Platform.OS === 'ios' && !reduce;
  return <View style={[{ overflow: 'hidden', backgroundColor: frosted ? withAlpha(c.surface3, 0.35) : c.surface3,
    borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong }, style]}>
    {frosted && <BlurView tint={dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} intensity={80}
      style={StyleSheet.absoluteFill} />}
    {children}
  </View>;
}

/**
 * Progressive blur along a screen edge, like iOS bars over scrolling content:
 * strongest at the edge and fading to nothing. A light dim toward the edge
 * keeps the status bar and the floating dock legible over bright photos.
 */
export function EdgeBlur({ edge, height, dim = 0.55 }: { edge: 'top' | 'bottom'; height: number; dim?: number }) {
  const { c, dark } = useTheme();
  const reduce = useReduceTransparency();
  const top = edge === 'top';
  const direction = { start: { x: 0, y: top ? 0 : 1 }, end: { x: 0, y: top ? 1 : 0 } };
  const blur = Platform.OS === 'ios' && !reduce;
  return <View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, height }, top ? { top: 0 } : { bottom: 0 }]}>
    {blur && <MaskedView style={StyleSheet.absoluteFill} maskElement={
      <LinearGradient colors={['black', 'rgba(0,0,0,0.55)', 'transparent']} locations={[0, 0.35, 1]} {...direction}
        style={StyleSheet.absoluteFill} />}>
      <BlurView tint={dark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'} intensity={70}
        style={StyleSheet.absoluteFill} />
    </MaskedView>}
    <LinearGradient colors={[withAlpha(c.bg, blur ? dim : 0.94), withAlpha(c.bg, 0)]} {...direction}
      style={StyleSheet.absoluteFill} />
  </View>;
}
