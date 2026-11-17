import type { Palette } from '../../lib/theme';

export const clamp01 = (value: number) => (Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0);

/** Parses #rgb, #rrggbb, #rrggbbaa, rgb() and rgba() into 0–255 channels and 0–1 alpha. */
function parse(color: string): [number, number, number, number] | null {
  const value = color.trim();
  if (value.startsWith('#')) {
    const hex = value.slice(1);
    const full = hex.length === 3 || hex.length === 4 ? hex.split('').map(ch => ch + ch).join('') : hex;
    if (full.length !== 6 && full.length !== 8) return null;
    const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), full.length === 8 ? n(6) / 255 : 1];
  }
  const match = value.match(/^rgba?\(([^)]+)\)$/i);
  if (!match) return null;
  const parts = match[1].split(',').map(part => parseFloat(part));
  if (parts.length < 3 || parts.some(part => Number.isNaN(part))) return null;
  return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
}

/** The color at `alpha` × its own opacity, as rgba(). Unknown formats pass through. */
export function rgbaOf(color: string, alpha: number) {
  const parsed = parse(color);
  if (!parsed) return color;
  const [r, g, b, a] = parsed;
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${Math.round(clamp01(alpha * a) * 1000) / 1000})`;
}

/**
 * boxShadow for lit parts of graphs and glows. On dark it is a true glow; on
 * light it becomes a tight colored drop shadow, which reads as depth rather
 * than a gray haze. `strength` scales the opacity (0–1.5).
 */
export function glowFor(c: Palette, color: string | undefined, radius: number, strength = 1) {
  const r = Math.max(1, Math.round(radius));
  if (c.mode === 'dark') {
    return `0px 0px ${r}px ${color ? rgbaOf(color, 0.6 * strength) : rgbaOf(c.glow, strength)}`;
  }
  return `0px ${Math.max(1, Math.round(r * 0.22))}px ${Math.max(2, Math.round(r * 0.6))}px ${
    color ? rgbaOf(color, 0.28 * strength) : rgbaOf(c.glowSoft, 1.6 * strength)}`;
}
