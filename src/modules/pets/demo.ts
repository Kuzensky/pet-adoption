import type {
  Pet,
  Application,
  History,
  Rescue,
  Assignment,
  Notification,
  RoleRequest,
  Audit,
  Profile,
  Shelter,
} from './types';
const cloudinaryImage = (id: string) => {
  // Olive's source is a tall portrait. Pad it into the square card instead of
  // using a fill crop, which would remove her face near the top of the photo.
  const transform = id === 'olive'
    ? 'f_auto,q_auto,c_pad,b_auto,w_900,h_900'
    : 'f_auto,q_auto,c_fill,g_auto,w_900,h_900';
  return `https://res.cloudinary.com/dxmitxco1/image/upload/${transform}/pawlink/demo-pets/${id}.jpg`;
};
const petPhoto = (id: string, alt_text: string) => ({
  path: `pawlink/demo-pets/${id}`,
  alt_text,
  url: cloudinaryImage(id),
});
export const demoPets: Pet[] = [
  {
    id: 'milo',
    animal_id: 'animal-milo',
    name: 'Milo',
    species: 'dog',
    breed: 'Chocolate Labrador mix',
    age_group: 'young',
    age_label: '2 years',
    size: 'large',
    sex: 'male',
    description:
      'Milo believes every new person is a friend he hasn’t met yet. This gentle, sun-loving boy is happiest on a slow walk, with a tennis ball nearby and his favorite human by his side. He’s ready to make the ordinary days feel a little more special.',
    temperament: ['Gentle', 'Playful', 'People-loving'],
    care_requirements:
      'Daily walks, a little space to play, and a family who can continue his positive-reinforcement training. Our team will discuss his care needs with you.',
    availability: 'in_care',
    media: [petPhoto('milo', 'Milo, a chocolate Labrador mix against a blue background')],
    total_count: 11,
  },
  {
    id: 'luna',
    animal_id: 'animal-luna',
    name: 'Luna',
    species: 'cat',
    breed: 'Domestic shorthair',
    age_group: 'young',
    age_label: '1 year',
    size: 'small',
    sex: 'female',
    description:
      'A quiet companion with a curious little heart. Luna likes sunny windows, feather toys, and settling in beside you while you read. Give her a little time and she’ll give you all her trust.',
    temperament: ['Curious', 'Calm', 'Affectionate'],
    care_requirements:
      'An indoor home with a quiet place to settle, daily play, and regular veterinary care.',
    availability: 'in_care',
    media: [petPhoto('luna', 'Luna, a fluffy light-colored cat against a pink background')],
    total_count: 11,
  },
  {
    id: 'buddy',
    animal_id: 'animal-buddy',
    name: 'Buddy',
    species: 'dog',
    breed: 'Terrier mix',
    age_group: 'adult',
    age_label: '4 years',
    size: 'medium',
    sex: 'male',
    description:
      'Buddy has perfected the art of being your best friend. A cheerful walking partner and a champion nap-taker, he is looking for a steady routine and a warm spot in your home.',
    temperament: ['Loyal', 'Easygoing', 'Sociable'],
    care_requirements:
      'A consistent routine, moderate exercise, and a patient family. Meet him with the shelter team to talk about the right fit.',
    availability: 'in_care',
    media: [petPhoto('buddy', 'Buddy, a brown and white terrier mix tilting his head')],
    total_count: 11,
  },
  {
    id: 'olive',
    animal_id: 'animal-olive',
    name: 'Olive',
    species: 'cat',
    breed: 'Domestic shorthair',
    age_group: 'adult',
    age_label: '3 years',
    size: 'small',
    sex: 'female',
    description:
      'Olive is a soft-hearted observer who finds joy in the little things: a cardboard box, a sunny corner, and a reassuring voice. She would love a calm home where she can blossom.',
    temperament: ['Gentle', 'Independent'],
    care_requirements: 'Indoor living and a slow introduction to new people and other pets.',
    availability: 'in_care',
    media: [petPhoto('olive', 'Olive, a gray and white cat against a lilac background')],
    total_count: 11,
  },
  {
    id: 'archie',
    animal_id: 'animal-archie',
    name: 'Archie',
    species: 'dog',
    breed: 'Siberian husky',
    age_group: 'baby',
    age_label: '10 months',
    size: 'large',
    sex: 'male',
    description:
      'All paws, possibility, and puppy energy. Archie is learning about the world and would love a patient person to show him the way, one small adventure at a time.',
    temperament: ['Energetic', 'Clever', 'Playful'],
    care_requirements:
      'Puppy training, supervised socialization, and someone with time for his daily learning and care.',
    availability: 'in_care',
    media: [petPhoto('archie', 'Archie, a happy young husky against a yellow background')],
    total_count: 11,
  },
  {
    id: 'cleo',
    animal_id: 'animal-cleo',
    name: 'Cleo',
    species: 'cat',
    breed: 'Siamese mix',
    age_group: 'senior',
    age_label: '8 years',
    size: 'small',
    sex: 'female',
    description:
      'Cleo has a lifetime of love left to share. She prefers gentle company, cozy blankets, and an unhurried life. Her ideal home comes with a sunny window and a kind heart.',
    temperament: ['Quiet', 'Affectionate'],
    care_requirements: 'Senior wellness visits, comfortable indoor spaces, and a calm daily routine.',
    availability: 'on_hold',
    media: [petPhoto('cleo', 'Cleo, a Siamese mix sitting calmly')],
    total_count: 11,
  },
  {
    id: 'snowy',
    animal_id: 'animal-snowy',
    name: 'Snowy',
    species: 'cat',
    breed: 'Domestic mediumhair',
    age_group: 'baby',
    age_label: '5 months',
    size: 'small',
    sex: 'female',
    description:
      'Snowy is a bright little kitten who loves climbing, chasing soft toys, and curling up beside a familiar person when playtime is over.',
    temperament: ['Curious', 'Playful', 'Sweet'],
    care_requirements:
      'Indoor living, kitten-safe enrichment, regular veterinary care, and a patient introduction to other pets.',
    availability: 'in_care',
    media: [petPhoto('snowy', 'Snowy, a white kitten against a light blue background')],
    total_count: 11,
  },
  {
    id: 'ash',
    animal_id: 'animal-ash',
    name: 'Ash',
    species: 'cat',
    breed: 'British shorthair mix',
    age_group: 'young',
    age_label: '1 year',
    size: 'small',
    sex: 'male',
    description:
      'Ash is an observant young cat who warms up through quiet play and gentle company. Once comfortable, he follows his favorite people from room to room.',
    temperament: ['Calm', 'Curious', 'Loyal'],
    care_requirements:
      'A calm indoor home, daily interactive play, scratching surfaces, and time to settle at his own pace.',
    availability: 'in_care',
    media: [petPhoto('ash', 'Ash, a gray young cat against a purple background')],
    total_count: 11,
  },
  {
    id: 'daisy',
    animal_id: 'animal-daisy',
    name: 'Daisy',
    species: 'dog',
    breed: 'Maltese mix',
    age_group: 'adult',
    age_label: '5 years',
    size: 'small',
    sex: 'female',
    description:
      'Daisy is a cheerful little companion who enjoys gentle walks, lap time, and greeting familiar faces with her whole body wagging.',
    temperament: ['Cheerful', 'Affectionate', 'Gentle'],
    care_requirements:
      'Regular grooming, light daily exercise, dental care, and a home where she can stay close to her people.',
    availability: 'in_care',
    media: [petPhoto('daisy', 'Daisy, a small fluffy dog against a yellow background')],
    total_count: 11,
  },
  {
    id: 'bruno',
    animal_id: 'animal-bruno',
    name: 'Bruno',
    species: 'dog',
    breed: 'Rottweiler',
    age_group: 'young',
    age_label: '2 years',
    size: 'large',
    sex: 'male',
    description:
      'Bruno is a smart, devoted dog who enjoys structured play and learning new skills. He is looking for a confident family ready to continue his training.',
    temperament: ['Loyal', 'Clever', 'Confident'],
    care_requirements:
      'Consistent positive-reinforcement training, daily exercise, secure outdoor space, and thoughtful introductions.',
    availability: 'in_care',
    media: [petPhoto('bruno', 'Bruno, a young Rottweiler against a light blue background')],
    total_count: 11,
  },
  {
    id: 'maple',
    animal_id: 'animal-maple',
    name: 'Maple',
    species: 'dog',
    breed: 'Beagle',
    age_group: 'adult',
    age_label: '4 years',
    size: 'medium',
    sex: 'female',
    description:
      'Maple is a friendly explorer with a wonderful nose and a soft spot for treats. She enjoys relaxed adventures and settling beside her people afterward.',
    temperament: ['Friendly', 'Curious', 'Food-motivated'],
    care_requirements:
      'Leashed walks, scent-based enrichment, a secure home environment, and steady routines that reward calm behavior.',
    availability: 'in_care',
    media: [petPhoto('maple', 'Maple, a beagle wearing a red collar against a green background')],
    total_count: 11,
  },
];
/**
 * Sample shelters (fictional), each caring for some of the sample pets. Photos
 * are free-licensed stock from Unsplash (unsplash.com/license).
 */
export const demoShelters: Omit<Shelter, 'in_care' | 'on_hold'>[] = [
  {
    id: 'pawlink-shelter', name: 'Happy Tails Rescue', city: 'Quezon City', address: 'Sample address, Quezon City',
    phone: null, email: 'hello@example.org', photo_url: 'https://images.unsplash.com/photo-1594004844563-536a03a6e532?w=900&q=80&fit=crop',
    description: 'A rescue caring for dogs and cats through shelter care, fostering, and adoption.',
  },
  {
    id: 'bayside-paws', name: 'Bayside Paws Haven', city: 'Pasay', address: 'Sample address, Pasay',
    phone: null, email: 'bayside@example.org', photo_url: 'https://images.unsplash.com/photo-1779059903689-4595edae99bf?w=900&q=80&fit=crop',
    description: 'A small rescue near the bay that takes in strays and nurses them back to health.',
  },
  {
    id: 'second-chance', name: 'Second Chance Sanctuary', city: 'Pasig', address: 'Sample address, Pasig',
    phone: null, email: 'secondchance@example.org', photo_url: 'https://images.unsplash.com/photo-1769634847839-64142e1dd4c0?w=900&q=80&fit=crop',
    description: 'Gives older and special-needs animals the time they need before adoption.',
  },
];
const shelterOf: Record<string, string> = {
  milo: 'pawlink-shelter', luna: 'pawlink-shelter', buddy: 'pawlink-shelter', olive: 'pawlink-shelter',
  archie: 'bayside-paws', cleo: 'bayside-paws', snowy: 'bayside-paws', ash: 'bayside-paws',
  daisy: 'second-chance', bruno: 'second-chance', maple: 'second-chance',
};

// Sample public health facts (fictional); pets without an entry share nothing yet.
const sampleHealth: Record<string, Partial<Pet>> = {
  milo: { vaccination_status: 'up_to_date', spay_neuter_status: 'done', microchipped: 'yes', health_checked_on: '2026-10-28',
    health_summary: 'Healthy at his last check. Enjoys long walks and has no known allergies.' },
  buddy: { vaccination_status: 'up_to_date', spay_neuter_status: 'done', microchipped: 'yes', health_checked_on: '2026-11-02' },
  cleo: { vaccination_status: 'in_progress', spay_neuter_status: 'scheduled', microchipped: 'no',
    health_summary: 'Second vaccination booked for next week; spay scheduled after that.' },
  bruno: { vaccination_status: 'up_to_date', spay_neuter_status: 'done', microchipped: 'yes', health_checked_on: '2026-09-15',
    health_summary: 'Senior dog in good health; eats a joint-support diet the shelter can share details of.' },
};

export const demo = {
  pets: clone(demoPets).map((p) => {
    const shelter = demoShelters.find((s) => s.id === (shelterOf[p.id] ?? demoShelters[0].id))!;
    return { ...p, ...sampleHealth[p.id], status: 'published', version: 1, shelter_id: shelter.id, shelter_name: shelter.name };
  }),
  shelters: demoShelters,
  applications: [] as Application[],
  histories: [] as History[],
  rescues: [] as Rescue[],
  assignments: [] as Assignment[],
  notifications: [] as Notification[],
  requests: [] as RoleRequest[],
  audit: [] as Audit[],
  profiles: [
    { id: 'demo-adopter', full_name: 'Alex', memberships: [{ role: 'adopter' }] },
    {
      id: 'demo-volunteer',
      full_name: 'Sam',
      memberships: [{ role: 'adopter' }, { role: 'volunteer' }],
    },
    { id: 'demo-staff', full_name: 'Jamie', memberships: [{ role: 'adopter' }, { role: 'staff' }] },
    {
      id: 'demo-admin',
      full_name: 'Morgan',
      memberships: [{ role: 'adopter' }, { role: 'admin' }],
    },
  ] as Profile[],
};

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}
