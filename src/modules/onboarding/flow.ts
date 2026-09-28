export function destinationAfterIntro(onboardingComplete: boolean, signedIn: boolean) {
  if (!onboardingComplete) return '/onboarding' as const;
  if (!signedIn) return '/auth' as const;
  return '/' as const;
}
