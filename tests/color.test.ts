import { describe, expect, it } from 'vitest';
import { accents } from '../src/lib/accents';
import { contrast, readableInk } from '../src/lib/color';

const dark = '#0B0B0C';
const white = '#FFFFFF';

describe('contrast', () => {
  it('runs from 1 for identical colors to 21 for black on white', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#777777')).toBe(1);
  });
});

describe('readableInk', () => {
  it('gives the light coral accent white text that clears AA', () => {
    expect(readableInk('#D2412E')).toBe(white);
    expect(contrast('#D2412E', white)).toBeGreaterThan(4.5);
  });

  it('keeps near-black on the bright dark-mode accents', () => {
    for (const hex of ['#F4F4F2', '#3BE8D8', '#C6F84A', '#FFC94A', '#FF7A66', '#B39BFF', '#6E9BFF']) {
      expect(readableInk(hex)).toBe(dark);
    }
  });

  it('gives every light-mode accent preset white text at 4.5:1 or better', () => {
    for (const { label, light } of Object.values(accents)) {
      expect(readableInk(light), label).toBe(white);
      expect(contrast(light, white), label).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives every dark-mode accent preset near-black text at 4.5:1 or better', () => {
    for (const { label, dark: hex } of Object.values(accents)) {
      expect(readableInk(hex), label).toBe(dark);
      expect(contrast(hex, dark), label).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('always returns whichever ink contrasts more', () => {
    for (let r = 0; r <= 255; r += 51) for (let g = 0; g <= 255; g += 51) for (let b = 0; b <= 255; b += 51) {
      const hex = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
      const ink = readableInk(hex);
      expect(contrast(hex, ink)).toBeGreaterThanOrEqual(contrast(hex, ink === white ? dark : white));
    }
  });
});
