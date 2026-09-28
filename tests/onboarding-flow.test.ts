import { describe, expect, it } from 'vitest';
import { destinationAfterIntro } from '../src/modules/onboarding/flow';

describe('native launch flow', () => {
  it('shows onboarding on a first launch', () => {
    expect(destinationAfterIntro(false, false)).toBe('/onboarding');
    expect(destinationAfterIntro(false, true)).toBe('/onboarding');
  });

  it('asks returning guests to sign in', () => {
    expect(destinationAfterIntro(true, false)).toBe('/auth');
  });

  it('takes returning signed-in users home', () => {
    expect(destinationAfterIntro(true, true)).toBe('/');
  });
});
