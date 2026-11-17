/**
 * Accent presets, kept free of React Native imports so tests can check them.
 * `dark` is tuned to glow on near-black and carries near-black text; `light`
 * carries white text at 4.5:1 or better (tests/color.test.ts checks both).
 */
export type AccentId = 'mono' | 'teal' | 'lime' | 'amber' | 'coral' | 'violet' | 'blue';

export const accents: Record<AccentId, { label: string; dark: string; light: string }> = {
  mono: { label: 'Mono', dark: '#F4F4F2', light: '#18181B' },
  teal: { label: 'Teal', dark: '#3BE8D8', light: '#008075' },
  lime: { label: 'Lime', dark: '#C6F84A', light: '#4F7A00' },
  amber: { label: 'Amber', dark: '#FFC94A', light: '#9E6500' },
  coral: { label: 'Coral', dark: '#FF7A66', light: '#D2412E' },
  violet: { label: 'Violet', dark: '#B39BFF', light: '#6A4EE0' },
  blue: { label: 'Blue', dark: '#6E9BFF', light: '#2D5BE3' },
};
