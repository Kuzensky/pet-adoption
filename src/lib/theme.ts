import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, useWindowDimensions, type ViewStyle } from 'react-native';
import { accents, type AccentId } from './accents';
import { mix, readableInk, withAlpha } from './color';

// ─── Monochrome theme ──────────────────────────────────────────────────────
// Neutrals carry the whole interface (black and white, like the references);
// one customizable accent is reserved for glow, graphs and the active state.
// Contrast ratios (WCAG 2.1) are noted so a token is never reused on a surface
// it was not checked against.

export type ThemeMode = 'dark' | 'light';
export type ModePreference = ThemeMode | 'system';
// Accent presets live in ./accents, where tests check their text contrast.
export { accents, type AccentId } from './accents';
export const accentOrder = Object.keys(accents) as AccentId[];

export type Palette = {
  mode: ThemeMode;
  /** Screen canvas. */
  bg: string;
  /** Cards on the canvas. */
  surface: string;
  /** Chips, fields and wells inside cards. */
  surface2: string;
  /** Pressed or raised fill; dock and sheet backgrounds. */
  surface3: string;
  line: string;
  lineStrong: string;
  /** Primary text: 17:1 on bg in both modes. */
  ink: string;
  /** Secondary text: at least 5.7:1 on bg and surface. */
  ink2: string;
  /** Tertiary text, placeholders and decoration: at least 3:1. */
  ink3: string;
  /** Primary buttons are an inverted pill: white on dark, black on light. */
  inverse: string;
  onInverse: string;
  accent: string;
  /** Text and icons drawn on an accent fill. */
  accentInk: string;
  /** Accent tint mixed into the canvas, for selected wells. */
  accentSoft: string;
  /** Accent used as text on the canvas. */
  accentText: string;
  /** Glow colors for boxShadow and Skia blurs. */
  glow: string;
  glowSoft: string;
  /** Yellow highlight: badges, featured cards and status chips. */
  highlight: string;
  /** Pale yellow for tinted cards. */
  highlightSoft: string;
  /** Text and icons on the yellow highlight. */
  onHighlight: string;
  danger: string;
  dangerSoft: string;
  onDanger: string;
  scrim: string;
  /** boxShadow for raised cards: soft depth in light mode, a dark drop in dark mode. */
  raised: string;
};

type Neutrals = Omit<Palette, 'mode' | 'accent' | 'accentInk' | 'accentSoft' | 'accentText' | 'glow' | 'glowSoft'>;
const neutrals: Record<ThemeMode, Neutrals> = {
  dark: {
    bg: '#09090A',
    surface: '#131315',
    surface2: '#1B1B1E',
    surface3: '#252529',
    line: 'rgba(255,255,255,0.07)',
    lineStrong: 'rgba(255,255,255,0.16)',
    ink: '#F4F4F2',
    ink2: '#A3A3A8', // 7.4:1 on surface
    ink3: '#6B6B70', // 3.5:1 on surface
    inverse: '#F4F4F2',
    onInverse: '#09090A',
    highlight: '#FFD447',
    highlightSoft: '#2A2410',
    onHighlight: '#111111',
    danger: '#FF6B5F',
    dangerSoft: '#2A1412',
    onDanger: '#09090A',
    scrim: 'rgba(0,0,0,0.6)',
    raised: '0px 12px 32px rgba(0,0,0,0.45)',
  },
  light: {
    // Clean white canvas with cool blue-grey wells, like the original PawLink.
    bg: '#FFFFFF',
    surface: '#FFFFFF',
    surface2: '#F3F6FB',
    surface3: '#E6ECF5',
    line: 'rgba(23,37,84,0.08)',
    lineStrong: 'rgba(23,37,84,0.14)',
    ink: '#111111', // 18.9:1 on white
    ink2: '#5E5E66', // 6.0:1 on bg, 6.4:1 on white
    ink3: '#8A8A92', // 3.4:1 on white
    // Replaced by the accent in derivePalette, so light mode leads with color.
    inverse: '#18181B',
    onInverse: '#FFFFFF',
    highlight: '#FFD447',
    highlightSoft: '#FFF6D6',
    onHighlight: '#111111',
    danger: '#B8322A', // 5.1:1 on dangerSoft, 6.1:1 on white; white on it 6.1:1
    dangerSoft: '#FBE9E7',
    onDanger: '#FFFFFF',
    scrim: 'rgba(24,24,27,0.4)',
    raised: '0px 8px 24px rgba(23,37,84,0.08), 0px 1px 2px rgba(23,37,84,0.06)',
  },
};

// Color math (alpha, mixing, WCAG contrast, ink on an accent) lives in ./color.
export { contrast, luminance, mix, readableInk, withAlpha } from './color';

/** The full palette for a mode and accent. */
export function derivePalette(mode: ThemeMode, accentId: AccentId): Palette {
  const base = neutrals[mode];
  const accent = accents[accentId][mode];
  const dark = mode === 'dark';
  return {
    ...base,
    mode,
    accent,
    accentInk: readableInk(accent),
    accentSoft: mix(accent, base.bg, dark ? 0.16 : 0.14),
    accentText: accentId === 'mono' ? base.ink : accent,
    glow: withAlpha(accent, dark ? 0.55 : 0.32),
    glowSoft: withAlpha(accent, dark ? 0.22 : 0.14),
    // Light mode leads with the accent: primary buttons, selections and your own
    // chat bubbles take its color. Dark mode keeps the bright inverted pill.
    ...(dark ? {} : { inverse: accent, onInverse: readableInk(accent) }),
  };
}

/**
 * Legacy token names, kept for the shared web-era components (ui.tsx and the
 * staff workspace). The object is updated in place whenever the theme changes,
 * so read it at render time, never copy it into module-level constants.
 */
function legacyColors(p: Palette) {
  return {
    primary: p.inverse,
    primaryHover: p.ink,
    primarySoft: p.surface2,
    primaryBorder: p.lineStrong,
    onPrimary: p.onInverse,
    highlight: p.accent,
    highlightSoft: p.accentSoft,
    highlightBorder: p.ink,
    // Text and icons on the solid highlight (selected chips).
    onHighlight: p.accentInk,
    // Text on the pale highlight surfaces (not on the solid accent).
    highlightInk: p.ink,
    // Attention chips use the theme's yellow, so urgent items stand out from info.
    attentionSoft: p.highlightSoft,
    success: p.accent,
    successSoft: p.accentSoft,
    successBorder: p.accent,
    successInk: p.accentText,
    danger: p.danger,
    dangerSoft: p.dangerSoft,
    dangerBorder: p.danger,
    background: p.bg,
    surface: p.surface,
    surfaceAlt: p.surface2,
    ink: p.ink,
    muted: p.ink2,
    line: p.line,
    lineStrong: p.ink3,
    overlay: p.scrim,
    accentPurple: p.accentText,
    accentPurpleSoft: p.accentSoft,
    accentPink: p.accent,
    accentPinkSoft: p.accentSoft,
    cream: p.surface,
    creamDeep: p.accentSoft,
    charcoal: p.inverse,
  };
}

/** Legacy native names (NativeUI's old `nativeColors`), also updated in place. */
function legacyNative(p: Palette) {
  return {
    canvas: p.bg,
    fill: p.surface,
    ink: p.ink,
    blue: p.accent,
    blueDeep: p.accentText,
    yellow: p.accent,
    red: p.danger,
    softBlue: p.surface2,
    softYellow: p.accentSoft,
    softRed: p.dangerSoft,
    secondary: p.ink2,
    separator: p.line,
  };
}

const initialPalette = derivePalette('light', 'blue');
export const colors = legacyColors(initialPalette);
export const nativeColors = legacyNative(initialPalette);

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { sm: 12, md: 16, lg: 20, xl: 24, xxl: 28, pill: 999 };
export const shadow = {
  card: '0px 1px 2px rgba(0,0,0,0.06)',
  raised: initialPalette.raised,
};
export const bp = { sm: 600, md: 768, lg: 1024, xl: 1440 };
export const motion = { fast: 150, base: 200 };

let paletteVersion = 0;

/** Points the legacy token objects at a new palette. Called by the appearance provider. */
export function applyPalette(p: Palette) {
  Object.assign(colors, legacyColors(p));
  Object.assign(nativeColors, legacyNative(p));
  shadow.raised = p.raised;
  paletteVersion += 1;
}

/**
 * Module-level styles that follow the theme: the factory reruns after each
 * palette change, the first time a key is read.
 */
export function themedStyles<T extends object>(factory: () => T): T {
  let version = -1;
  let cache = factory();
  return new Proxy({} as T, {
    get(_target, key) {
      if (version !== paletteVersion) {
        cache = factory();
        version = paletteVersion;
      }
      return cache[key as keyof T];
    },
  });
}

export type Layout = {
  width: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  reduceMotion: boolean;
};

export function useLayout(): Layout {
  const { width } = useWindowDimensions();
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let disposed = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (!disposed) setReduceMotion(value);
      })
      .catch(() => {});
    // react-native-web returns undefined here when matchMedia is unavailable
    // (static export prerender), so the subscription is optional.
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      disposed = true;
      subscription?.remove();
    };
  }, []);
  return {
    width,
    isMobile: width < bp.md,
    isTablet: width >= bp.md && width < bp.lg,
    isDesktop: width >= bp.lg,
    reduceMotion,
  };
}

/**
 * Escape-to-close for overlays.
 *
 * React Native's Modal also closes on Escape, but it only arms that handler
 * once its show animation has resolved — an Escape pressed in the first frame
 * after opening is dropped. This listens from the moment the overlay opens.
 */
export function useEscape(enabled: boolean, onEscape: () => void) {
  const latest = useRef(onEscape);
  latest.current = onEscape;
  useEffect(() => {
    if (Platform.OS !== 'web' || !enabled || typeof document === 'undefined') return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') latest.current();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [enabled]);
}

/**
 * Hover and press state for a Pressable.
 *
 * Deliberately NOT Pressable's `style` callback: expo-router's `<Link asChild>`
 * clones its child onto an anchor element, and a function `style` is dropped in
 * that clone — silently unstyling every control rendered as a link. Spreading
 * plain handlers and a plain object style works in both cases.
 */
export function useInteraction() {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  return {
    hovered,
    pressed,
    active: hovered || pressed,
    handlers: {
      onHoverIn: () => setHovered(true),
      onHoverOut: () => setHovered(false),
      onPressIn: () => setPressed(true),
      onPressOut: () => setPressed(false),
    },
  };
}

// React Native Web accepts CSS transitions through the style prop; native
// ignores them. Press feedback is handled separately so native still responds.
export function transition(properties: string, duration: number = motion.fast): ViewStyle | null {
  return Platform.OS === 'web'
    ? ({
        transitionProperty: properties,
        transitionDuration: `${duration}ms`,
        transitionTimingFunction: 'ease-out',
      } as unknown as ViewStyle)
    : null;
}

export const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });

/** Display face for headings; must match the family registered in the root layout. */
export const display = 'PlusJakartaSans_800ExtraBold';
export const contactEmail = process.env.EXPO_PUBLIC_CONTACT_EMAIL || 'hello@example.org';
