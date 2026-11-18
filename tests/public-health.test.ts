import { describe, expect, it } from 'vitest';
import { hasPublicHealth, healthFacts } from '../src/modules/pets/health';
import { listingSchema } from '../src/modules/pets/schemas';
import { demo } from '../src/modules/pets/demo';

const listing = {
  name: 'Pebble', species: 'dog' as const, breed: 'Mixed breed', age_group: 'baby' as const, age_label: 'About 4 months',
  size: 'small' as const, sex: 'unknown' as const, description: 'Brought in from the seawall; shy, then cuddly.',
  care_requirements: 'A patient home.', temperament: '', internal_notes: '', medical_notes: '',
  vaccination_status: 'unknown' as const, spay_neuter_status: 'unknown' as const, microchipped: 'unknown' as const,
  health_summary: '', health_checked_on: '',
};

describe('public health summary', () => {
  it('shows only confirmed facts, in a fixed order, and hides unknowns', () => {
    expect(healthFacts({ vaccination_status: 'up_to_date', spay_neuter_status: 'unknown', microchipped: 'no' }))
      .toEqual([{ label: 'Vaccinations', value: 'Up to date' }, { label: 'Microchipped', value: 'No' }]);
    expect(hasPublicHealth({ vaccination_status: 'unknown', spay_neuter_status: 'unknown', microchipped: 'unknown', health_summary: '  ' })).toBe(false);
    expect(hasPublicHealth({ health_summary: 'Healthy at intake.' })).toBe(true);
  });

  it('reads a date-only check date without shifting it by time zone', () => {
    const [fact] = healthFacts({ health_checked_on: '2026-11-01' });
    expect(fact.label).toBe('Last health check');
    expect(fact.value).toBe(new Date(2026, 10, 1).toLocaleDateString());
  });

  it('validates the staff form: optional past date, summary length', () => {
    expect(listingSchema.safeParse(listing).success).toBe(true);
    expect(listingSchema.safeParse({ ...listing, health_checked_on: '2026-11-01' }).success).toBe(true);
    expect(listingSchema.safeParse({ ...listing, health_checked_on: '2999-01-01' }).success).toBe(false);
    expect(listingSchema.safeParse({ ...listing, health_checked_on: '01/11/2026' }).success).toBe(false);
    expect(listingSchema.safeParse({ ...listing, health_summary: 'x'.repeat(601) }).error?.issues[0].message)
      .toBe('Keep the public health summary under 600 characters.');
  });

  it('gives some sample pets health facts and keeps the rest unshared', () => {
    expect(demo.pets.filter(hasPublicHealth).map(p => p.id).sort()).toEqual(['bruno', 'buddy', 'cleo', 'milo']);
  });
});
