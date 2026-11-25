/**
 * Pure builder for the Project demo sample workspace: no device, network or
 * React Native access, so tests can check that its records line up.
 * demo-dataset.ts stores the result on the device.
 */
import type { DemoChatData } from '../chat/demo';
import type { Conversation, ShelterMessage } from '../chat/types';
import type { AdoptionJourney, Appointment, FollowUp } from '../applications/journey-types';
import { consentVersion, type ProfileDraft } from '../onboarding/profile';
import { clone, demo, demoPets, demoShelters } from './demo';
import type { Application, ApplicationStatus, Assignment, History, Notification, Pet, Rescue, RoleRequest } from './types';
import type { SavedPet } from './useSavedPets';

export type Snapshot = Pick<typeof demo, 'applications' | 'histories' | 'rescues' | 'assignments' | 'notifications' | 'requests' | 'audit'>
  & { version: 1; pets: Pick<Pet, 'id' | 'availability' | 'status'>[] };

/** Sample staff who reply for each shelter (names are fictional). */
export const demoStaffNames: Record<string, string> = {
  'pawlink-shelter': 'Ana Santos', 'bayside-paws': 'Miguel Reyes', 'second-chance': 'Liza Tan',
};

const ago = (days: number, hours = 0) => new Date(Date.now() - (days * 24 + hours) * 3_600_000).toISOString();
const ahead = (days: number, hour = 10) => {
  const date = new Date(Date.now() + days * 86_400_000);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};
const pet = (id: string) => demo.pets.find(p => p.id === id)!;
const shelterName = (id: string) => demoShelters.find(s => s.id === id)!.name;

export type DemoDataset = ReturnType<typeof buildDemoDataset>;

/** Builds every sample store for one person. Pure apart from timestamps and the person's id/name. */
export function buildDemoDataset(userId: string, name: string) {
  const first = name.split(' ')[0] || 'there';
  const answers = (home: string, contact = 'Messages in PawLink') => ({ home,
    experience: 'Grew up with dogs and cared for a neighbour’s cat for a year.',
    care_plan: 'Morning and evening walks, a quiet corner to settle in, and a vet check in the first week.',
    contact, consent: true });
  const histories: History[] = [];
  const event = (entity_type: string, entity_id: string, previous_state: string | null, new_state: string,
    reason: string, created_at: string, actor_id: string | null = 'demo-staff') =>
    histories.push({ id: histories.length + 1, entity_type, entity_id, actor_id, previous_state, new_state, reason, created_at });

  type Seed = { id: string; listing: string; adopter: string; status: ApplicationStatus; created: string;
    home: string; steps: [ApplicationStatus | null, ApplicationStatus, string, string][] };
  const seeds: Seed[] = [
    { id: 'demo-app-luna', listing: 'luna', adopter: userId, status: 'under_review', created: ago(2),
      home: 'Condo unit, no other pets', steps: [[null, 'submitted', 'Application submitted', ago(2)],
        ['submitted', 'under_review', 'Happy Tails Rescue started reviewing your answers.', ago(1, 3)]] },
    { id: 'demo-app-archie', listing: 'archie', adopter: userId, status: 'interview', created: ago(5),
      home: 'House with a fenced yard', steps: [[null, 'submitted', 'Application submitted', ago(5)],
        ['submitted', 'under_review', 'Review started', ago(4)],
        ['under_review', 'interview', 'We would like to meet you and talk about Archie’s exercise needs.', ago(1)]] },
    { id: 'demo-app-bruno', listing: 'bruno', adopter: userId, status: 'approved', created: ago(9),
      home: 'Ground-floor apartment near a park', steps: [[null, 'submitted', 'Application submitted', ago(9)],
        ['submitted', 'under_review', 'Review started', ago(8)], ['under_review', 'interview', 'Interview arranged', ago(6)],
        ['interview', 'approved', 'Bruno is reserved for you. We will arrange his handover.', ago(2)]] },
    { id: 'demo-app-maple', listing: 'maple', adopter: userId, status: 'placement_completed', created: ago(26),
      home: 'Townhouse with a small garden', steps: [[null, 'submitted', 'Application submitted', ago(26)],
        ['submitted', 'under_review', 'Review started', ago(25)], ['under_review', 'interview', 'Interview arranged', ago(22)],
        ['interview', 'approved', 'Maple is reserved for you.', ago(14)],
        ['approved', 'placement_completed', 'Handover completed. Welcome home, Maple!', ago(7, 2)]] },
    { id: 'demo-app-jordan-milo', listing: 'milo', adopter: 'demo-customer-jordan', status: 'submitted', created: ago(0, 5),
      home: 'House with two adults', steps: [[null, 'submitted', 'Application submitted', ago(0, 5)]] },
    { id: 'demo-app-casey-snowy', listing: 'snowy', adopter: 'demo-customer-casey', status: 'under_review', created: ago(3),
      home: 'Apartment, works from home', steps: [[null, 'submitted', 'Application submitted', ago(3)],
        ['submitted', 'under_review', 'Review started', ago(2)]] },
    { id: 'demo-app-riley-bruno', listing: 'bruno', adopter: 'demo-customer-riley', status: 'rejected', created: ago(8),
      home: 'Shared house', steps: [[null, 'submitted', 'Application submitted', ago(8)],
        ['submitted', 'rejected', 'Bruno has been reserved for another adopter. Thank you for applying.', ago(2)]] },
  ];
  const applications: Application[] = seeds.map(s => {
    const p = pet(s.listing);
    s.steps.forEach(([from, to, reason, at]) => event('application', s.id, from, to, reason, at,
      to === 'submitted' ? s.adopter : 'demo-staff'));
    return { id: s.id, animal_id: p.animal_id, listing_id: p.id, adopter_id: s.adopter, status: s.status,
      answers: answers(s.home), checklist: {}, interview_at: null, interview_details: null,
      created_at: s.created, updated_at: s.steps.at(-1)![3], pet_name: p.name };
  });

  // Adoption journeys: appointments, handover and aftercare.
  const appointment = (application: Application, kind: Appointment['kind'], starts_at: string,
    status: Appointment['status'], details: string): Appointment => ({ id: `${application.id}-${kind}`,
    application_id: application.id, organization_id: pet(application.listing_id).shelter_id!, adopter_id: application.adopter_id,
    kind, starts_at, details, status, response_note: '', version: 1, created_at: ago(1), updated_at: ago(1) });
  const followUp = (application: Application, day: 7 | 30, due_at: string, done: boolean): FollowUp => ({
    id: `${application.id}-day-${day}`, application_id: application.id, organization_id: pet(application.listing_id).shelter_id!,
    adopter_id: application.adopter_id, day_number: day, due_at,
    update_text: done ? 'Maple sleeps on the sofa and loves her evening walks. She is eating well.' : '',
    needs_help: false, responded_at: done ? ago(5) : null, reviewed_at: done ? ago(4) : null,
    response_message: done ? 'So happy to hear it! Message us any time.' : '', version: done ? 3 : 1 });
  const byId = Object.fromEntries(applications.map(a => [a.id, a]));
  const journeys: Record<string, AdoptionJourney> = {};
  for (const application of applications) {
    const shelter = pet(application.listing_id).shelter_id!;
    journeys[application.id] = { application: { ...application, shelter_id: shelter, shelter_name: shelterName(shelter),
      care_requirements: pet(application.listing_id).care_requirements },
      appointments: [], handover: null, follow_ups: [], history: [] };
  }
  journeys['demo-app-archie'].appointments.push(appointment(byId['demo-app-archie'], 'interview', ahead(1, 10), 'proposed',
    'Video call or visit at Bayside Paws Haven reception. Bring any questions about Archie’s routine.'));
  const brunoHandover = appointment(byId['demo-app-bruno'], 'handover',
    new Date(Date.now() + 12 * 3_600_000).toISOString(), 'confirmed',
    'Collect Bruno at Second Chance Sanctuary. Bring a leash and his carrier; we will go through his care notes together.');
  journeys['demo-app-bruno'].appointments.push(
    { ...appointment(byId['demo-app-bruno'], 'interview', ago(6), 'completed', 'Interview at Second Chance Sanctuary.'), created_at: ago(7) },
    brunoHandover);
  journeys['demo-app-maple'].appointments.push(
    { ...appointment(byId['demo-app-maple'], 'handover', ago(7, 2), 'completed', 'Handover at Second Chance Sanctuary.'), created_at: ago(10) });
  journeys['demo-app-maple'].handover = { acknowledged_at: ago(8), completed_at: ago(7, 2),
    adopter_acknowledgments: { care: true, support: true, ready: true } };
  // Day 7 is due now so the aftercare response can be demonstrated; day 30 follows.
  journeys['demo-app-maple'].follow_ups.push(followUp(byId['demo-app-maple'], 7, ago(0, 2), false),
    followUp(byId['demo-app-maple'], 30, ahead(21), false));
  journeys['demo-app-jordan-milo'].application.pet_name = 'Milo';

  // Rescue reports, a volunteer assignment and volunteer requests.
  const rescues: Rescue[] = [
    { id: 'demo-rescue-seawall', organization_id: 'bayside-paws', reporter_id: userId, reporter_name: name,
      reporter_contact: 'Messages in PawLink', description: 'Thin brown puppy hiding under a bench, limping on the front left leg.',
      location_details: 'Seawall walkway, near the third lamp post from the playground.', urgency: 'high', status: 'triaged',
      triage_notes: 'A volunteer will check on the puppy this evening.', created_at: ago(1, 6) },
    { id: 'demo-rescue-market', organization_id: 'pawlink-shelter', reporter_id: 'demo-customer-dana', reporter_name: 'Dana Cruz',
      reporter_contact: 'dana@example.org', description: 'Mother cat with three kittens behind the market stalls.',
      location_details: 'Back alley behind the public market, beside the blue water tank.', urgency: 'medium', status: 'submitted',
      created_at: ago(0, 3) },
    { id: 'demo-rescue-bridge', organization_id: 'bayside-paws', reporter_id: 'demo-customer-casey', reporter_name: 'Casey Lim',
      reporter_contact: 'casey@example.org', description: 'Senior dog sleeping under the footbridge for two nights.',
      location_details: 'Footbridge over the creek, east side, under the stairs.', urgency: 'medium', status: 'assigned',
      triage_notes: 'Offered to an approved volunteer for a welfare check.', created_at: ago(1) },
  ];
  event('rescue', 'demo-rescue-seawall', null, 'submitted', 'Private report received', ago(1, 6), userId);
  event('rescue', 'demo-rescue-seawall', 'submitted', 'triaged', 'A volunteer will check on the puppy this evening.', ago(1));
  event('rescue', 'demo-rescue-market', null, 'submitted', 'Private report received', ago(0, 3), 'demo-customer-dana');
  event('rescue', 'demo-rescue-bridge', null, 'submitted', 'Private report received', ago(1), 'demo-customer-casey');
  event('rescue', 'demo-rescue-bridge', 'submitted', 'assigned', 'Offered to an approved volunteer.', ago(0, 8));
  const assignments: Assignment[] = [{ id: 'demo-assignment-bridge', report_id: 'demo-rescue-bridge', volunteer_id: userId,
    safety_instructions: 'Approach slowly and do not try to lift the dog. Bring water and photograph any injuries from a distance.',
    status: 'offered', created_at: ago(0, 8) }];
  const requests: RoleRequest[] = [
    { id: 'demo-volunteer-request', user_id: userId, organization_id: 'bayside-paws', reason: 'I live near the bay and walk there daily.',
      status: 'approved', created_at: ago(14), decision_reason: 'Welcome to the volunteer team!',
      details: { availability: 'Weekday evenings and Saturday mornings', experience: 'Walked shelter dogs during college.',
        contact: 'Messages in PawLink', consent: true }, profile_snapshot: { full_name: name, city: 'Quezon City' } },
    { id: 'demo-volunteer-request-taylor', user_id: 'demo-customer-taylor', organization_id: 'pawlink-shelter',
      reason: 'I would like to help with feeding and socialising cats.', status: 'pending', created_at: ago(1),
      details: { availability: 'Sundays', experience: 'Fostered two kittens last year.', contact: 'taylor@example.org', consent: true },
      profile_snapshot: { full_name: 'Taylor Gomez', city: 'Pasig' } },
  ];

  const notification = (id: string, title: string, body: string, created_at: string, target_type: string,
    target_id: string, read = false): Notification => ({ id, title, body, created_at, read_at: read ? created_at : null,
    user_id: userId, target_type, target_id });
  const notifications: Notification[] = [
    { ...notification('demo-note-bruno-handover', 'Appointment reminder',
      'Your handover for Bruno is coming up within 24 hours.', ago(0), 'application', brunoHandover.application_id),
      reminder_appointment_id: brunoHandover.id },
    notification('demo-note-archie', 'Interview proposed for Archie', 'Bayside Paws Haven proposed an interview for tomorrow.', ago(1), 'application', 'demo-app-archie'),
    notification('demo-note-bruno', 'Bruno is reserved for you', 'Second Chance Sanctuary approved your application.', ago(2), 'application', 'demo-app-bruno'),
    notification('demo-note-assignment', 'New rescue assignment offer', 'Bayside Paws Haven offered you a welfare check.', ago(0, 8), 'assignment', 'demo-assignment-bridge'),
    notification('demo-note-rescue', 'Your rescue report was triaged', 'A volunteer will check on the puppy this evening.', ago(1), 'rescue', 'demo-rescue-seawall'),
    notification('demo-note-maple', 'Maple’s 7-day check-in is due', 'Tell Second Chance Sanctuary how Maple is settling in.', ago(0, 2), 'application', 'demo-app-maple'),
  ];

  // Conversations with each shelter, plus another customer's thread for the staff inbox.
  const chat: DemoChatData = { threads: [], messages: [], reads: {}, payloads: {}, assets: [], reports: [] };
  const thread = (shelter: string, customer: string, customerName: string): Conversation => {
    const value: Conversation = { id: `demo-thread-${shelter}-${customer}`, organization_id: shelter, customer_id: customer,
      customer_name: customerName, shelter_name: shelterName(shelter),
      shelter_photo: demoShelters.find(s => s.id === shelter)!.photo_url, assigned_staff_id: null,
      assigned_staff_name: null, restricted: false, restriction_reason: null, unread_count: 0, other_read_seq: 0,
      last_message: null, created_at: ago(30), updated_at: ago(30) };
    chat.threads.push(value);
    return value;
  };
  const say = (t: Conversation, side: 'customer' | 'shelter' | 'system', body: string, at: string,
    context?: { type: ShelterMessage['context_type']; id: string; name: string }) => {
    const message: ShelterMessage = { id: `${t.id}-${chat.messages.length + 1}`, seq: chat.messages.length + 1,
      conversation_id: t.id, sender_id: side === 'customer' ? t.customer_id : side === 'shelter' ? `demo-staff-${t.organization_id}` : null,
      sender_side: side, sender_name: side === 'customer' ? t.customer_name : side === 'shelter'
        ? demoStaffNames[t.organization_id] : 'Adoption update', body,
      context_type: context?.type ?? null, context_id: context?.id ?? null, context_name: context?.name ?? null,
      client_key: null, created_at: at, attachment: null };
    chat.messages.push(message);
    t.updated_at = at;
    return message;
  };
  const read = (t: Conversation, actor: string, seq: number) => { chat.reads[`${t.id}:${actor}`] = seq; };
  const happy = thread('pawlink-shelter', userId, name);
  say(happy, 'customer', 'Hi! Is Luna comfortable around other cats? I might adopt a second one later.', ago(2, 2),
    { type: 'listing', id: 'luna', name: 'Luna' });
  const lunaReply = say(happy, 'shelter', `Hi ${first}! Luna lived with two calm cats in her foster home and did well after a slow introduction.`, ago(1, 22));
  say(happy, 'system', 'Application for Luna is now under review.', ago(1, 3), { type: 'application', id: 'demo-app-luna', name: 'Luna' });
  read(happy, userId, lunaReply.seq); read(happy, `demo-staff-${happy.organization_id}`, lunaReply.seq);
  const bay = thread('bayside-paws', userId, name);
  say(bay, 'system', 'Interview proposed for Archie.', ago(1), { type: 'application', id: 'demo-app-archie', name: 'Archie' });
  const bayAsk = say(bay, 'customer', 'Could the interview be in the morning? I work afternoons.', ago(0, 20));
  read(bay, `demo-staff-${bay.organization_id}`, bayAsk.seq);
  say(bay, 'shelter', 'Of course. Tomorrow at 10:00 is on hold for you. Please confirm it in your journey.', ago(0, 18));
  read(bay, userId, bayAsk.seq);
  const second = thread('second-chance', userId, name);
  say(second, 'system', 'Bruno is reserved for you. Handover arranged.', ago(2), { type: 'application', id: 'demo-app-bruno', name: 'Bruno' });
  const handover = say(second, 'shelter', 'Bruno’s handover is confirmed. Bring a leash; we will walk you through his medication.', ago(1, 20));
  say(second, 'customer', 'Thank you! Maple has settled in well, by the way.', ago(1, 18));
  read(second, userId, handover.seq + 1); read(second, `demo-staff-${second.organization_id}`, handover.seq + 1);
  const jordan = thread('pawlink-shelter', 'demo-customer-jordan', 'Jordan Reyes');
  say(jordan, 'customer', 'Hello! I just applied for Milo. Is he good with teenagers?', ago(0, 4), { type: 'listing', id: 'milo', name: 'Milo' });

  const saved: SavedPet[] = ['olive', 'daisy'].map((id, index) => ({ listing_id: id, saved_at: ago(3 + index),
    is_available: pet(id).availability === 'in_care', is_listed: true, pet: clone(pet(id)) }));
  const profile: ProfileDraft = { full_name: name, age: 28, city: 'Quezon City', contact: '', species: ['dog', 'cat'],
    pet_ages: [], pet_sizes: [], home: { housing: 'Apartment', pets: 'None at the moment', children: 'No',
      experience: 'Grew up with dogs.', time_available: 'Evenings and weekends' },
    onboarding_step: 4, consent_version: consentVersion, completed_at: ago(30) };

  const petState = demo.pets.map(p => ({ id: p.id, status: 'published', availability: clone(demoPets).find(b => b.id === p.id)!.availability }));
  petState.find(p => p.id === 'bruno')!.availability = 'on_hold';
  Object.assign(petState.find(p => p.id === 'maple')!, { availability: 'adopted', status: 'archived' });
  const dataset: Snapshot = { version: 1, applications, histories, rescues, assignments, notifications, requests,
    audit: [], pets: petState as Snapshot['pets'] };
  return { dataset, journeys, chat, saved, profile };
}

