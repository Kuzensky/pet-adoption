import type { Pet } from './types';
export type PreferenceMatch = 'species' | 'age' | 'size';
export type PetSuggestion = { pet: Pet; matches: PreferenceMatch[] };
export type PetPreferences = { species: string[]; pet_ages: string[]; pet_sizes: string[] };
export function suggestSamplePets(pets: Pet[], preferences: PetPreferences): PetSuggestion[] {
  return pets.filter(pet => pet.status === 'published' && pet.availability === 'in_care').map((pet, order) => {
    const matches: PreferenceMatch[] = [];
    if (preferences.species.includes(pet.species)) matches.push('species');
    if (preferences.pet_ages.includes(pet.age_group)) matches.push('age');
    if (preferences.pet_sizes.includes(pet.size)) matches.push('size');
    return { pet, matches, order, score: matches.reduce((sum, match) => sum + (match === 'species' ? 3 : 1), 0) };
  }).sort((a,b) => b.score-a.score || a.order-b.order).slice(0,6).map(({pet,matches})=>({pet,matches}));
}
export function suggestionReason({pet,matches}: PetSuggestion): string {
  if (!matches.length) return 'Available for adoption. Explore their profile and care needs.';
  const traits: string[] = [];
  if (matches.includes('size')) traits.push(pet.size);
  if (matches.includes('age')) traits.push(({baby:'very young',young:'younger',adult:'adult',senior:'older'})[pet.age_group]);
  const species = matches.includes('species') && pet.species !== 'other' ? pet.species : 'pet';
  const description=`${traits.join(', ')} ${species}`;
  return `Matches your preference for ${traits.length ? `${/^[aeiou]/i.test(description)?'an':'a'} ${description}` : `${species === 'pet' ? 'this type of pet' : `${species}s`}`}.`;
}
