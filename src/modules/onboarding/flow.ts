export function destinationAfterIntro(onboardingComplete: boolean, signedIn: boolean, profileComplete = true) {
  if (!onboardingComplete) return '/onboarding' as const;
  if (!signedIn) return '/welcome' as const;
  if (!profileComplete) return '/profile-setup' as const;
  return '/' as const;
}
