/**
 * The Project demo dataset: one persistent, resettable sample workspace per
 * signed-in person, kept entirely on the device. It never touches live
 * records or permissions. Every sample store (records, adoption journeys,
 * chat, saved pets and the sample profile) is seeded together so the
 * workflows line up: the same application appears in My Journey, the staff
 * queue, its conversation and its notifications.
 */
import { readDeviceJson, writeDeviceJson } from '../../lib/device-json';
import { forgetDemoChatCache } from '../chat/api';
import type { ProfileDraft } from '../onboarding/profile';
import { clone, demo, demoPets } from './demo';
import { buildDemoDataset, type Snapshot } from './demo-fixtures';

const datasetKey = (userId: string) => `pawlink.demo-dataset.v1.${userId}`;
const journeysKey = (userId: string) => `pawlink.demo-journeys.v1.${userId}`;
const chatKey = (userId: string) => `pawlink.chat-demo.${userId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
const savedKey = (userId: string) => `pawlink.saved-pets.v1.${userId}`;
const draftsKey = (userId: string) => `pawlink.application-drafts.v1.${userId}`;
const profileKey = (userId: string) => `pawlink.demo-profile.v1.${userId}`;

let activeUser: string | null = null;
let lastSaved = '';

function snapshot(): Snapshot {
  return { version: 1, applications: demo.applications, histories: demo.histories, rescues: demo.rescues,
    assignments: demo.assignments, notifications: demo.notifications, requests: demo.requests, audit: demo.audit,
    pets: demo.pets.map(p => ({ id: p.id, availability: p.availability, status: p.status })) };
}

function apply(value: Snapshot) {
  const base = clone(demoPets);
  demo.pets.forEach(p => {
    const original = base.find(b => b.id === p.id);
    const saved = value.pets.find(s => s.id === p.id);
    p.availability = saved?.availability ?? original?.availability ?? p.availability;
    p.status = saved?.status ?? 'published';
  });
  demo.applications = clone(value.applications);
  demo.histories = clone(value.histories);
  demo.rescues = clone(value.rescues);
  demo.assignments = clone(value.assignments);
  demo.notifications = clone(value.notifications);
  demo.requests = clone(value.requests);
  demo.audit = clone(value.audit);
}

async function seed(userId: string, name: string, keepProfile: boolean) {
  const built = buildDemoDataset(userId, name);
  await Promise.all([
    writeDeviceJson(datasetKey(userId), built.dataset),
    writeDeviceJson(journeysKey(userId), built.journeys),
    writeDeviceJson(chatKey(userId), built.chat),
    writeDeviceJson(savedKey(userId), built.saved),
    writeDeviceJson(draftsKey(userId), []),
  ]);
  if (!keepProfile || !(await readDeviceJson<ProfileDraft>(profileKey(userId))))
    await writeDeviceJson(profileKey(userId), built.profile);
  forgetDemoChatCache();
  return built.dataset;
}

/** Loads (or first seeds) this person's sample workspace into memory. */
export async function activateDemoDataset(userId: string, name: string) {
  const saved = await readDeviceJson<Snapshot>(datasetKey(userId));
  const value = saved?.version === 1 ? saved : await seed(userId, name, true);
  apply(value);
  activeUser = userId;
  lastSaved = JSON.stringify(snapshot());
}

/** Clears every sample store for this person and seeds the dataset again. */
export async function resetDemoDataset(userId: string, name: string) {
  apply(await seed(userId, name, true));
  activeUser = userId;
  lastSaved = JSON.stringify(snapshot());
}

/** The person viewing the sample workspace; personal lists show only their records, like live data. */
export function demoViewer() {
  return activeUser;
}

/** Stops writing sample changes (leaving the demo); the in-memory records reload next time. */
export function deactivateDemoDataset() {
  activeUser = null;
}

/** Persists sample record changes made through any API; skipped when nothing changed. */
export async function saveDemoDataset() {
  if (!activeUser) return;
  const value = JSON.stringify(snapshot());
  if (value === lastSaved) return;
  lastSaved = value;
  await writeDeviceJson(datasetKey(activeUser), JSON.parse(value));
}

/** Wraps an API object so sample-record changes made by its calls are saved. */
export function persistDemoChanges<T extends object>(target: T): T {
  for (const name of Object.keys(target) as (keyof T)[]) {
    const original = target[name];
    if (typeof original !== 'function') continue;
    target[name] = ((...args: unknown[]) => {
      const save = () => saveDemoDataset().catch(() => {});
      const result = (original as (...a: unknown[]) => unknown).apply(target, args);
      // Keep synchronous helpers synchronous; save after asynchronous calls settle.
      if (result && typeof (result as Promise<unknown>).then === 'function')
        return (result as Promise<unknown>).finally(save);
      void save();
      return result;
    }) as T[keyof T];
  }
  return target;
}
