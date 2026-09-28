import { describe, expect, it } from 'vitest';
import { contributors, normalizeDisplayName } from '../src/modules/settings/account';

describe('account settings', () => {
  it('normalizes a display name before saving', () => {
    expect(normalizeDisplayName('  Christian   Nayre  ')).toBe('Christian Nayre');
  });

  it('rejects empty and oversized names', () => {
    expect(() => normalizeDisplayName('   ')).toThrow('Enter your name.');
    expect(() => normalizeDisplayName('x'.repeat(101))).toThrow('100 characters or fewer');
  });

  it('lists the project contributors', () => {
    expect(contributors).toEqual(['Christian Nayre', 'John Alcaraz']);
  });
});
