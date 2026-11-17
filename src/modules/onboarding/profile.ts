import { z } from 'zod';

export const consentVersion = '2026-11-v1';
export const homeSchema = z.object({
  housing: z.string().max(100).default(''),
  pets: z.string().max(1000).default(''),
  children: z.string().max(1000).default(''),
  experience: z.string().max(1500).default(''),
  time_available: z.string().max(500).default(''),
});
export const profileSchema = z.object({
  full_name: z.string().trim().min(1, 'Enter your full name.').max(100),
  age: z.number().int().min(1).max(120),
  city: z.string().trim().min(1, 'Enter your city or municipality.').max(100),
  contact: z.string().trim().max(200),
  // Empty arrays mean any/no preference, consistently on client and server.
  species: z.array(z.enum(['dog','cat','other'])),
  pet_ages: z.array(z.enum(['baby','young','adult','senior'])),
  pet_sizes: z.array(z.enum(['small','medium','large'])),
  home: homeSchema,
  onboarding_step: z.number().int().min(0).max(4),
  consent_version: z.string().nullable(),
  completed_at: z.string().nullable(),
});
export type PersonalProfile = z.infer<typeof profileSchema>;
export type ProfileDraft = Omit<PersonalProfile, 'age'> & { age: number | null };
export function emptyProfile(name = '', contact = ''): ProfileDraft {
  return { full_name: name, age: null, city: '', contact, species: [], pet_ages: [], pet_sizes: [],
    home: { housing: '', pets: '', children: '', experience: '', time_available: '' },
    onboarding_step: 0, consent_version: null, completed_at: null };
}
export function safeDestination(next?: string) {
  return next?.startsWith('/') && !next.startsWith('//') && !next.startsWith('/auth')
    && !next.startsWith('/profile-setup') && !next.startsWith('/welcome') && !next.startsWith('/intro')
    && !next.startsWith('/onboarding') ? next : '/';
}
