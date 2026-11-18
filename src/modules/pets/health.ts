/**
 * Public health summary: a few adopter-facing facts staff choose to publish
 * on a listing. Private medical notes are a separate record and never appear
 * here. Unknown facts are left out of the public view rather than shown as
 * "Unknown", so a listing only states what the shelter has confirmed.
 */
export type VaccinationStatus = 'up_to_date' | 'in_progress' | 'not_started' | 'unknown';
export type SpayNeuterStatus = 'done' | 'scheduled' | 'not_yet' | 'not_applicable' | 'unknown';
export type Microchipped = 'yes' | 'no' | 'unknown';

export type PublicHealth = {
  vaccination_status?: VaccinationStatus;
  spay_neuter_status?: SpayNeuterStatus;
  microchipped?: Microchipped;
  health_summary?: string;
  health_checked_on?: string | null;
};

export const vaccinationOptions: { value: VaccinationStatus; label: string }[] = [
  { value: 'up_to_date', label: 'Up to date' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'not_started', label: 'Not started' },
  { value: 'unknown', label: 'Not shared' },
];
export const spayNeuterOptions: { value: SpayNeuterStatus; label: string }[] = [
  { value: 'done', label: 'Done' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'not_yet', label: 'Not yet' },
  { value: 'not_applicable', label: 'Not applicable' },
  { value: 'unknown', label: 'Not shared' },
];
export const microchipOptions: { value: Microchipped; label: string }[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'unknown', label: 'Not shared' },
];

const label = <T extends string>(options: { value: T; label: string }[], value?: T) =>
  options.find(o => o.value === value)?.label;

/** The facts an adopter sees, in display order; unknown values are omitted. */
export function healthFacts(pet: PublicHealth): { label: string; value: string }[] {
  const facts: { label: string; value: string }[] = [];
  if (pet.vaccination_status && pet.vaccination_status !== 'unknown')
    facts.push({ label: 'Vaccinations', value: label(vaccinationOptions, pet.vaccination_status)! });
  if (pet.spay_neuter_status && pet.spay_neuter_status !== 'unknown')
    facts.push({ label: 'Spayed or neutered', value: label(spayNeuterOptions, pet.spay_neuter_status)! });
  if (pet.microchipped && pet.microchipped !== 'unknown')
    facts.push({ label: 'Microchipped', value: label(microchipOptions, pet.microchipped)! });
  if (pet.health_checked_on)
    facts.push({ label: 'Last health check', value: new Date(`${pet.health_checked_on.slice(0, 10)}T00:00:00`).toLocaleDateString() });
  return facts;
}

/** Whether the listing has anything public to say about health. */
export function hasPublicHealth(pet: PublicHealth) {
  return healthFacts(pet).length > 0 || !!pet.health_summary?.trim();
}
