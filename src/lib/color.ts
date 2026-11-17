/**
 * Color math with no React Native imports, so tests can run it in Node.
 * theme.ts re-exports all of it.
 */

/** `#RGB` or `#RRGGBB` as [r, g, b], each 0–255. */
function channels(hex: string) {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map(ch => ch + ch).join('') : value.slice(0, 6);
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
}

/** `#RRGGBB` at the given opacity, as an rgba() string. */
export function withAlpha(hex: string, alpha: number) {
  const [r, g, b] = channels(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Blend `hex` into `base`: amount 0 is all base, 1 is all hex. */
export function mix(hex: string, base: string, amount: number) {
  const a = channels(hex);
  const b = channels(base);
  return '#' + a.map((v, i) => Math.round(b[i] + (v - b[i]) * amount).toString(16).padStart(2, '0')).join('');
}

/**
 * WCAG relative luminance, from 0 (black) to 1 (white). Channels are
 * linearized first, then weighted by how bright each looks to the eye, so
 * green counts about ten times as much as blue.
 */
export function luminance(hex: string) {
  const [r, g, b] = channels(hex).map(value => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, from 1 (identical) to 21 (black on white). Body text needs 4.5. */
export function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/**
 * The ink (near-black or white) to draw text and icons with on an accent
 * fill: whichever contrasts more, white on an exact tie. Every accent preset,
 * and any custom color added later, goes through here.
 */
export function readableInk(hex: string): string {
  const dark = '#0B0B0C';
  const light = '#FFFFFF';
  return contrast(hex, light) >= contrast(hex, dark) ? light : dark;
}
