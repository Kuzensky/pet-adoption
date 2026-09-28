import type { Pet } from './types';

// Temporary client-side quarantine. The source object must also be removed
// from Supabase Storage and its pet_media record by a shelter administrator.
const quarantinedListingIds = new Set(['86925bde-0eb2-4b0b-98cc-ce948a0f662f']);

export function quarantinePetMedia(pet: Pet): Pet {
  return quarantinedListingIds.has(pet.id) ? { ...pet, media: [] } : pet;
}
