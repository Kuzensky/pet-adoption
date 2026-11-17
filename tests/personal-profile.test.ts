import { describe, expect, it } from 'vitest';
import { emptyProfile, profileSchema, safeDestination } from '../src/modules/onboarding/profile';

describe('personal onboarding', () => {
  it('accepts any preferences and lets the shelter assess age', () => {
    const profile = { ...emptyProfile('Alex'), age: 16, city: 'Pasig' };
    expect(profileSchema.safeParse(profile).success).toBe(true);
  });
  it('requires actual personal information, with bounded age', () => {
    expect(profileSchema.safeParse(emptyProfile()).success).toBe(false);
    expect(profileSchema.safeParse({ ...emptyProfile('Alex'), age: 121, city: 'Pasig' }).success).toBe(false);
  });
  it('allows pet deep links without accepting external or entry-loop destinations', () => {
    expect(safeDestination('/pets/olive/apply')).toBe('/pets/olive/apply');
    for (const value of ['https://example.com', '//example.com', '/auth', '/welcome', '/profile-setup'])
      expect(safeDestination(value)).toBe('/');
  });
});
