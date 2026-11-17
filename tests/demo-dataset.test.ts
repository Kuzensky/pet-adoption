import { describe, expect, it } from 'vitest';
import { demo, demoShelters } from '../src/modules/pets/demo';
import { buildDemoDataset } from '../src/modules/pets/demo-fixtures';

const user = 'real-user-123';
const built = buildDemoDataset(user, 'Alex Rivera');
const { dataset, journeys, chat, saved, profile } = built;
const listing = (id: string) => demo.pets.find(p => p.id === id)!;

describe('Project demo dataset', () => {
  it('covers the three sample shelters and all eleven pet photos', () => {
    expect(demoShelters.map(s => s.name)).toEqual(['Happy Tails Rescue', 'Bayside Paws Haven', 'Second Chance Sanctuary']);
    expect(dataset.pets).toHaveLength(11);
    expect(new Set(demo.pets.map(p => p.shelter_id))).toEqual(new Set(demoShelters.map(s => s.id)));
  });

  it('gives this person applications at every main stage, with matching journeys', () => {
    const mine = dataset.applications.filter(a => a.adopter_id === user);
    expect(new Set(mine.map(a => a.status))).toEqual(new Set(['under_review', 'interview', 'approved', 'placement_completed']));
    for (const application of dataset.applications) {
      expect(listing(application.listing_id).animal_id).toBe(application.animal_id);
      expect(journeys[application.id].application.shelter_id).toBe(listing(application.listing_id).shelter_id);
      const steps = dataset.histories.filter(h => h.entity_type === 'application' && h.entity_id === application.id);
      expect(steps.at(-1)?.new_state).toBe(application.status);
    }
    expect(journeys['demo-app-archie'].appointments[0]).toMatchObject({ kind: 'interview', status: 'proposed' });
    expect(journeys['demo-app-bruno'].appointments.some(a => a.kind === 'handover' && a.status === 'confirmed')).toBe(true);
    expect(journeys['demo-app-maple'].handover?.completed_at).toBeTruthy();
    expect(journeys['demo-app-maple'].follow_ups.map(f => f.day_number)).toEqual([7, 30]);
  });

  it('reserves the approved pet and archives the adopted one, leaving one reservation per pet', () => {
    const state = (id: string) => dataset.pets.find(p => p.id === id)!;
    expect(state('bruno').availability).toBe('on_hold');
    expect(state('maple')).toMatchObject({ availability: 'adopted', status: 'archived' });
    const approved = dataset.applications.filter(a => a.status === 'approved');
    expect(new Set(approved.map(a => a.listing_id)).size).toBe(approved.length);
  });

  it('links rescues, assignments, requests, notifications and conversations to real sample records', () => {
    const ids = new Set([...dataset.applications.map(a => a.id), ...dataset.rescues.map(r => r.id),
      ...dataset.assignments.map(a => a.id), ...dataset.requests.map(r => r.id)]);
    for (const note of dataset.notifications) {
      expect(note.user_id).toBe(user);
      expect(ids.has(note.target_id!)).toBe(true);
    }
    for (const assignment of dataset.assignments)
      expect(dataset.rescues.some(r => r.id === assignment.report_id && r.status === 'assigned')).toBe(true);
    for (const rescue of dataset.rescues) expect(demoShelters.some(s => s.id === rescue.organization_id)).toBe(true);
    expect(chat.threads.filter(t => t.customer_id === user)).toHaveLength(3);
    for (const message of chat.messages) expect(chat.threads.some(t => t.id === message.conversation_id)).toBe(true);
    expect(chat.messages.map(m => m.seq)).toEqual(chat.messages.map((_, i) => i + 1));
  });

  it('keeps every record on sample ids, apart from the person it belongs to', () => {
    const json = JSON.stringify(built);
    expect(json).not.toMatch(/@(?!example\.org)[a-z]+\.[a-z]/i);
    expect(saved.map(s => s.listing_id)).toEqual(['olive', 'daisy']);
    expect(profile.completed_at).toBeTruthy();
  });
});
