import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, useWindowDimensions, type ViewStyle } from 'react-native';

// Contrast is a build constraint here: the e2e suite runs an axe scan that must
// report zero violations. Ratios against their intended background are noted so
// a token is never reused on a surface it was not checked against.
export const colors = {
  primary: Platform.OS === 'web' ? '#2563EB' : '#2E5FB6',
  primaryHover: Platform.OS === 'web' ? '#1D4ED8' : '#204B98',
  primarySoft: '#FFFFFF',
  primaryBorder: '#2563EB',
  highlight: Platform.OS === 'web' ? '#FFD60A' : '#FFD447',
  highlightSoft: Platform.OS === 'web' ? '#FFD60A' : '#FFF2BC',
  highlightBorder: '#111111',
  highlightInk: '#111111',
  success: '#2563EB',
  successSoft: '#FFFFFF',
  successBorder: '#2563EB',
  successInk: '#1D4ED8',
  danger: Platform.OS === 'web' ? '#111111' : '#B83232',
  dangerSoft: '#FFFFFF',
  dangerBorder: '#111111',
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#FFFFFF',
  ink: '#111111',
  muted: '#555555',
  line: '#D4D4D4',
  lineStrong: '#777777',
  overlay: 'rgba(17,17,17,0.65)',
  // Brand accents. Decorative and wordmark use only — the interactive system
  // (buttons, links, focus) stays on `primary`.
  accentPurple: '#1D4ED8',
  accentPurpleSoft: '#FFFFFF',
  accentPink: '#FFD60A',
  accentPinkSoft: '#FFFFFF',
  cream: '#FFFFFF',
  creamDeep: '#FFFFFF',
  charcoal: '#111111',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { sm: 10, md: 12, lg: 14, xl: 16, pill: 999 };
export const shadow = {
  card: '0px 1px 2px rgba(15,23,42,0.06)',
  raised: '0px 8px 24px rgba(15,23,42,0.10)',
};
export const bp = { sm: 600, md: 768, lg: 1024, xl: 1440 };
export const motion = { fast: 150, base: 200 };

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

/** Family name registered with expo-font in the root layout. */
export const displayFontName = 'ArchivoBlack';
/**
 * Heavy geometric display face for the hero headline and the wordmark. On web
 * the stack degrades to a system grotesk while the file loads; on native the
 * name must match the registered family exactly.
 */
export const display = Platform.select({
  web: `${displayFontName}, "Arial Black", "Helvetica Neue", Helvetica, Arial, sans-serif`,
  default: 'BricolageGrotesque_800ExtraBold',
});
export const shelterName = process.env.EXPO_PUBLIC_SHELTER_NAME || 'PawLink Animal Shelter';
export const contactEmail = process.env.EXPO_PUBLIC_CONTACT_EMAIL || 'hello@example.org';
