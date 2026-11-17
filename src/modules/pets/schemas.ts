import { z } from 'zod';
export const applicationSchema = z.object({
  home: z.string().trim().min(10, 'Tell us a little more about your home.').max(1500),
  experience: z
    .string()
    .trim()
    .min(10, 'Describe your experience, including if this is your first pet.')
    .max(1500),
  care_plan: z
    .string()
    .trim()
    .min(20, 'Include your daily routine and veterinary care plan.')
    .max(2500),
  contact: z.string().trim().min(5, 'Add an email or phone number.').max(200),
  consent: z.boolean().refine((v) => v, 'Please agree before submitting.'),
});
export const rescueSchema = z.object({
  organization_id: z.uuid('Choose a receiving shelter.'),
  reporter_name: z.string().trim().min(1, 'Your name is required.').max(100),
  reporter_contact: z.string().trim().min(5, 'Add a phone number or email.').max(200),
  description: z.string().trim().min(20, 'Describe the animal and the situation.').max(5000),
  location_details: z.string().trim().min(5, 'Add an address or nearby landmark.').max(1000),
  urgency: z.enum(['low', 'normal', 'urgent']),
  consent: z.boolean().refine((v) => v, 'Please agree before submitting.'),
});
export const listingSchema = z.object({
  name: z.string().trim().min(1).max(80),
  species: z.enum(['dog', 'cat', 'other']),
  breed: z.string().trim().min(1).max(100),
  age_group: z.enum(['baby', 'young', 'adult', 'senior']),
  age_label: z.string().trim().min(1).max(50),
  size: z.enum(['small', 'medium', 'large']),
  sex: z.enum(['female', 'male', 'unknown']),
  description: z.string().trim().min(20).max(5000),
  care_requirements: z.string().trim().min(10).max(3000),
  temperament: z.string().max(300),
  internal_notes: z.string().max(10000),
  medical_notes: z.string().max(10000),
});
export type ApplicationInput = z.infer<typeof applicationSchema>;
export type RescueInput = z.infer<typeof rescueSchema>;
export type ListingInput = z.infer<typeof listingSchema>;
