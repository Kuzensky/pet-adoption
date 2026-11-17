import { describe, expect, it } from 'vitest';
import { destinationAfterIntro } from '../src/modules/onboarding/flow';

describe('native launch flow', () => {
  it('shows onboarding on a first launch', () => {
    expect(destinationAfterIntro(false, false)).toBe('/onboarding');
    expect(destinationAfterIntro(false, true)).toBe('/onboarding');
  });

  it('offers an access choice when there is no saved identity', () => {
    expect(destinationAfterIntro(true, false)).toBe('/welcome');
  });

  it('takes returning signed-in users home', () => {
    expect(destinationAfterIntro(true, true)).toBe('/');
  });
  it('resumes personal onboarding for both guest and permanent identities', () => {
    expect(destinationAfterIntro(true, true, false)).toBe('/profile-setup');
  });
});
