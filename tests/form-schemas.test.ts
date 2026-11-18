import { describe, expect, it } from 'vitest';
import { listingSchema, rescueSchema } from '../src/modules/pets/schemas';

const report = {
  organization_id: 'bayside-paws',
  reporter_name: 'Sample Reporter',
  reporter_contact: '0917 555 0101',
  description: 'Thin brown dog limping on its front leg.',
  location_details: 'Corner of Mabini and Rizal',
  urgency: 'urgent' as const,
  consent: true,
};

const listing = {
  name: 'Pebble', species: 'dog' as const, breed: 'Mixed breed', age_group: 'baby' as const,
  age_label: 'About 4 months', size: 'small' as const, sex: 'unknown' as const,
  description: 'Brought in from the seawall; shy, then cuddly.', care_requirements: 'A patient home.',
  temperament: '', internal_notes: '', medical_notes: '',
  vaccination_status: 'unknown' as const, spay_neuter_status: 'unknown' as const, microchipped: 'unknown' as const,
  health_summary: '', health_checked_on: '',
};

describe('rescue report form', () => {
  it('accepts any chosen shelter, including sample shelters with readable ids', () => {
    // The server function still requires a live UUID; the form only needs a choice.
    expect(rescueSchema.safeParse(report).success).toBe(true);
    expect(rescueSchema.safeParse({ ...report, organization_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7' }).success).toBe(true);
  });

  it('asks for a shelter when none is chosen', () => {
    const result = rescueSchema.safeParse({ ...report, organization_id: '  ' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe('Choose a receiving shelter.');
  });
});

describe('animal intake form', () => {
  it('accepts a complete intake', () => {
    expect(listingSchema.safeParse(listing).success).toBe(true);
  });

  it('explains missing fields in plain words, not validator jargon', () => {
    const result = listingSchema.safeParse({ ...listing, name: '', description: 'Short', care_requirements: '' });
    const messages = result.error?.issues.map(i => i.message) ?? [];
    expect(messages).toEqual(expect.arrayContaining([
      'Add the pet’s name.',
      'Tell their story in at least 20 characters.',
      'Describe the home and care they need (at least 10 characters).',
    ]));
    expect(messages.join(' ')).not.toMatch(/expected|string|>=/i);
  });
});
