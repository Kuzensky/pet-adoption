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
} from './types';
const image = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=85`;
export const demoPets: Pet[] = [
  {
    id: 'milo',
    animal_id: 'animal-milo',
    name: 'Milo',
    species: 'dog',
    breed: 'Golden retriever mix',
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
    media: [
      {
        path: '',
        alt_text: 'Milo, a golden retriever sitting in the grass',
        url: image('photo-1552053831-71594a27632d'),
      },
    ],
    total_count: 6,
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
    media: [
      {
        path: '',
        alt_text: 'Luna, a curious tabby cat',
        url: image('photo-1573865526739-10659fec78a5'),
      },
    ],
    total_count: 6,
  },
  {
    id: 'buddy',
    animal_id: 'animal-buddy',
    name: 'Buddy',
    species: 'dog',
    breed: 'Labrador mix',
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
    media: [
      {
        path: '',
        alt_text: 'Buddy, a friendly dog outdoors',
        url: image('photo-1543466835-00a7907e9de1'),
      },
    ],
    total_count: 6,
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
    media: [
      {
        path: '',
        alt_text: 'Olive relaxing in a comfortable spot',
        url: image('photo-1514888286974-6c03e2ca1dba'),
      },
    ],
    total_count: 6,
  },
  {
    id: 'archie',
    animal_id: 'animal-archie',
    name: 'Archie',
    species: 'dog',
    breed: 'Mixed breed',
    age_group: 'baby',
    age_label: '6 months',
    size: 'medium',
    sex: 'male',
    description:
      'All paws, possibility, and puppy energy. Archie is learning about the world and would love a patient person to show him the way, one small adventure at a time.',
    temperament: ['Energetic', 'Clever', 'Playful'],
    care_requirements:
      'Puppy training, supervised socialization, and someone with time for his daily learning and care.',
    availability: 'in_care',
    media: [
      {
        path: '',
        alt_text: 'Archie, a young dog ready to play',
        url: image('photo-1587300003388-59208cc962cb'),
      },
    ],
    total_count: 6,
  },
  {
    id: 'cleo',
    animal_id: 'animal-cleo',
    name: 'Cleo',
    species: 'cat',
    breed: 'Domestic longhair',
    age_group: 'senior',
    age_label: '8 years',
    size: 'small',
    sex: 'female',
    description:
      'Cleo has a lifetime of love left to share. She prefers gentle company, cozy blankets, and an unhurried life. Her ideal home comes with a sunny window and a kind heart.',
    temperament: ['Quiet', 'Affectionate'],
    care_requirements: 'Regular grooming, senior wellness visits, and a calm indoor environment.',
    availability: 'on_hold',
    media: [
      {
        path: '',
        alt_text: 'Cleo, a cat resting peacefully',
        url: image('photo-1533738363-b7f9aef128ce'),
      },
    ],
    total_count: 6,
  },
];
export const demo = {
  pets: clone(demoPets).map((p) => ({ ...p, status: 'published', version: 1 })),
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
