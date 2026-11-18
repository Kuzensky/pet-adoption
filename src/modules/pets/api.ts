import * as Crypto from 'expo-crypto';
import { isDemo, requireClient } from '../../lib/supabase';
import { isProjectDemoDataEnabled } from '../../lib/project-demo';
import type { Database } from '../../lib/database.types';
import { demo, clone } from './demo';
import type {
  Application,
  Assignment,
  Audit,
  Filters,
  History,
  Notification,
  Pet,
  Profile,
  Rescue,
  RoleRequest,
  Shelter,
} from './types';
import type { ApplicationInput, RescueInput } from './schemas';
import { quarantinePetMedia } from './mediaSafety';
import { suggestSamplePets, type PetPreferences, type PetSuggestion } from './recommendations';
import { demoViewer, persistDemoChanges } from './demo-dataset';
// Without a shelter, sample lists show only the viewer's own records, as the live policies do.
const mine = (owner: string | null | undefined) => !demoViewer() || owner === demoViewer();

const useDemoData = () => isDemo || isProjectDemoDataEnabled();

export function errorMessage(error: unknown): string {
  const message =
    error && typeof error === 'object' && 'message' in error
      ? String(error.message)
      : 'Something went wrong. Please try again.';
  if (message.includes('schema cache') || message.includes('does not exist'))
    return 'The shelter database is being set up. Please try again shortly.';
  if (message.includes('Failed to fetch') || message.includes('Network request failed'))
    return 'We couldn’t connect. Check your internet connection and try again.';
  return message;
}
async function result<T>(request: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await request;
  if (error) throw error;
  return data as T;
}
async function signMedia(pet: Pet): Promise<Pet> {
  const safePet = quarantinePetMedia(pet);
  // Do not request a signed URL or render quarantined media in any app view.
  if (safePet !== pet) return safePet;
  const media = await Promise.all(
    (pet.media ?? []).map(async (m) => {
      if (m.url || !m.path) return m;
      const { data } = await requireClient().storage.from('pet-media').createSignedUrl(m.path, 900);
      return { ...m, url: data?.signedUrl };
    }),
  );
  return { ...pet, media };
}
export const api = {
  async suggestions(preferences: PetPreferences): Promise<PetSuggestion[]> {
    if (useDemoData()) return clone(suggestSamplePets(demo.pets,preferences));
    const rows = await result<PetSuggestion[]>(requireClient().rpc('get_pet_suggestions'));
    return Promise.all(rows.map(async row => ({...row,pet:await signMedia(row.pet)})));
  },
  async publicPetPhoto(pet:Pet):Promise<Pet>{return useDemoData()?quarantinePetMedia(pet):signMedia(pet);},
  async pets(filters: Filters = {}, id?: string): Promise<Pet[]> {
    if (useDemoData()) {
      const pets = demo.pets.filter(
        (p) =>
          p.status === 'published' &&
          p.availability !== 'adopted' &&
          (!id || p.id === id) &&
          (!filters.search ||
            `${p.name} ${p.breed}`.toLowerCase().includes(filters.search.toLowerCase())) &&
          (!filters.species || p.species === filters.species) &&
          (!filters.age || p.age_group === filters.age) &&
          (!filters.size || p.size === filters.size) &&
          (!filters.sex || p.sex === filters.sex) &&
          (!filters.availability || p.availability === filters.availability) &&
          (!filters.shelter || p.shelter_id === filters.shelter),
      );
      return clone(
        pets
          .slice((filters.page ?? 0) * 12, ((filters.page ?? 0) + 1) * 12)
          .map((p) => ({ ...p, total_count: pets.length })),
      );
    }
    const pets = await result<Pet[]>(
      requireClient().rpc('get_public_pets', {
        p_search: filters.search ?? '',
        p_species: filters.species || undefined,
        p_age: filters.age || undefined,
        p_size: filters.size || undefined,
        p_sex: filters.sex || undefined,
        p_availability: filters.availability || undefined,
        p_page: filters.page ?? 0,
        p_id: id ?? undefined,
        // Sent only when filtering, so this works before the multi-shelter migration is applied.
        ...(filters.shelter ? { p_shelter: filters.shelter } : {}),
      }),
    );
    return Promise.all(pets.map(signMedia));
  },
  /** Every shelter (or one, by id) with counts of its published animals in care and on hold. */
  async shelters(id?: string): Promise<Shelter[]> {
    if (useDemoData()) {
      return clone(demo.shelters.filter((s) => !id || s.id === id).map((s) => {
        const pets = demo.pets.filter((p) => p.shelter_id === s.id && p.status === 'published');
        return { ...s, in_care: pets.filter((p) => p.availability === 'in_care').length,
          on_hold: pets.filter((p) => p.availability === 'on_hold').length };
      }));
    }
    const rows = await result<Shelter[]>(requireClient().rpc('get_shelters', id ? { p_id: id } : {}));
    return rows.map((s) => ({ ...s, in_care: Number(s.in_care), on_hold: Number(s.on_hold) }));
  },
  async applications(shelter?:string): Promise<Application[]> {
    return useDemoData()
      ? clone(demo.applications.filter(a=>shelter?demo.pets.some(p=>p.animal_id===a.animal_id&&p.shelter_id===shelter):mine(a.adopter_id)))
      : result<Application[]>(requireClient().rpc('get_applications',shelter?{p_shelter:shelter}:{}));
  },
  async history(type: string, id: string): Promise<History[]> {
    return useDemoData()
      ? clone(demo.histories.filter((h) => h.entity_type === type && h.entity_id === id))
      : result<History[]>(
          requireClient()
            .from('status_history')
            .select('*')
            .eq('entity_type', type)
            .eq('entity_id', id)
            .order('created_at'),
        );
  },
  /** Staff listing records, filtered on the server to one shelter when given. */
  async listings(shelter?: string): Promise<Pet[]> {
    if (useDemoData()) return clone(demo.pets.filter(p => !shelter || p.shelter_id === shelter));
    let request = requireClient()
      .from('pet_listings')
      .select('*,pet_media(path,alt_text),animals!inner(status,organization_id)');
    if (shelter) request = request.eq('animals.organization_id', shelter);
    const data = await result<
      (Pet & { pet_media: Pet['media']; animals: { status: Pet['availability'] } })[]
    >(request.order('created_at', { ascending: false }).limit(100));
    return Promise.all(
      data.map((p) => signMedia({ ...p, media: p.pet_media, availability: p.animals.status })),
    );
  },
  async rescues(shelter?: string): Promise<Rescue[]> {
    return useDemoData()
      ? clone(demo.rescues.filter(r => shelter ? (r.organization_id ?? demo.shelters[0]?.id) === shelter : mine(r.reporter_id)))
      : result<Rescue[]>(
          requireClient()
            .from('rescue_reports')
            .select('*')
            .match(shelter ? { organization_id: shelter } : {})
            .order('created_at', { ascending: false })
            .limit(100),
        );
  },
  async assignments(): Promise<Assignment[]> {
    return useDemoData()
      ? clone(demo.assignments)
      : result<Assignment[]>(
          requireClient()
            .from('rescue_assignments')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100),
        );
  },
  async notifications(): Promise<Notification[]> {
    return useDemoData()
      ? clone(demo.notifications.filter(n => mine(n.user_id)))
      : result<Notification[]>(
          requireClient()
            .from('notifications')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100),
        );
  },
  async profiles(): Promise<Profile[]> {
    return useDemoData()
      ? clone(demo.profiles)
      : result<Profile[]>(
          requireClient()
            .from('profiles')
            .select('*,memberships(role)')
            .order('created_at', { ascending: false })
            .limit(100),
        );
  },
  async roleRequests(shelter?: string): Promise<RoleRequest[]> {
    return useDemoData()
      ? clone(demo.requests.filter(r => shelter ? (r.organization_id ?? demo.shelters[0]?.id) === shelter : mine(r.user_id)))
      : result<RoleRequest[]>(
          requireClient()
            .from('role_requests')
            .select('*')
            .match(shelter ? { organization_id: shelter } : {})
            .order('created_at', { ascending: false })
            .limit(100),
        );
  },
  async shelterVolunteers(shelter: string): Promise<Profile[]> {
    if (useDemoData()) {
      // Like the server: the sample volunteer plus everyone whose volunteer request this shelter approved.
      const sample = demo.profiles.filter(p => p.memberships?.some(m => m.role === 'volunteer'));
      const approved = demo.requests.filter(r => r.status === 'approved' && r.organization_id === shelter
        && !sample.some(p => p.id === r.user_id)).map(r => ({ id: r.user_id,
          full_name: r.profile_snapshot?.full_name ?? 'Approved volunteer',
          memberships: [{ role: 'adopter' }, { role: 'volunteer' }] }) as Profile);
      return clone([...sample, ...approved]);
    }
    return result<Profile[]>(requireClient().rpc('get_shelter_volunteers', { p_shelter: shelter }));
  },
  async audit(): Promise<Audit[]> {
    return useDemoData()
      ? clone(demo.audit).reverse()
      : result<Audit[]>(
          requireClient()
            .from('audit_events')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100),
        );
  },
  async submitApplication(
    id: string,
    answers: ApplicationInput,
    key: string,
    userId: string,
  ): Promise<string> {
    if (!useDemoData())
      return result<string>(
        requireClient().rpc('submit_application', {
          p_listing_id: id,
          p_answers: answers,
          p_idempotency_key: key,
        }),
      );
    const pet = demo.pets.find((p) => p.id === id);
    if (!pet || pet.availability !== 'in_care') throw new Error('This pet is no longer available.');
    if (
      demo.applications.some(
        (a) =>
          a.adopter_id === userId &&
          a.listing_id === id &&
          ['submitted', 'under_review', 'interview', 'approved'].includes(a.status),
      )
    )
      throw new Error('You already have an active application for this pet.');
    const appId = Crypto.randomUUID();
    demo.applications.push({
      id: appId,
      animal_id: pet.animal_id,
      listing_id: id,
      adopter_id: userId,
      status: 'submitted',
      answers,
      checklist: {},
      interview_at: null,
      interview_details: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      pet_name: pet.name,
    });
    event('application', appId, null, 'submitted', 'Application submitted', userId);
    return appId;
  },
  async submitRescue(data: RescueInput, key: string, userId?: string): Promise<string> {
    if (useDemoData()) {
      const id = Crypto.randomUUID();
      demo.rescues.push({
        ...data,
        id,
        reporter_id: userId ?? null,
        status: 'submitted',
        created_at: new Date().toISOString(),
      });
      event('rescue', id, null, 'submitted', 'Private report received', userId);
      return id;
    }
    const { data: response, error } = await requireClient().functions.invoke(
      'submit-rescue-report',
      { body: { ...data, idempotency_key: key } },
    );
    if (error) {
      const body = await error.context?.json?.().catch(() => null);
      throw new Error(body?.error?.message ?? error.message);
    }
    return response.id;
  },
  async command(
    name: string,
    args: Record<string, unknown>,
    actor = 'demo-staff',
  ): Promise<unknown> {
    if (!useDemoData()) {
      type Commands = Database['public']['Functions'];
      // The shared action dialog supplies a dynamic command envelope. SQL validates
      // its payload, authorization and current resource state atomically.
      return result(
        requireClient().rpc(name as keyof Commands, args as Commands[keyof Commands]['Args']),
      );
    }
    const id = String(args.p_id ?? '');
    const reason = String(args.p_reason ?? 'Updated by the shelter');
    const app = demo.applications.find((a) => a.id === id);
    const listing = demo.pets.find((p) => p.id === id);
    const report = demo.rescues.find((r) => r.id === id);
    const assignment = demo.assignments.find((a) => a.id === id);
    if (name === 'create_animal_and_listing') {
      const data = args.p_data as Partial<Pet> & { organization_id?: string };
      const createdId = Crypto.randomUUID();
      // Like the server: the new animal belongs to the shelter it was recorded for.
      const shelter = demo.shelters.find(s => s.id === data.organization_id) ?? demo.shelters[0];
      demo.pets.unshift({
        ...demo.pets[0],
        ...data,
        shelter_id: shelter?.id,
        shelter_name: shelter?.name,
        id: createdId,
        animal_id: Crypto.randomUUID(),
        status: 'draft',
        version: 1,
        availability: 'in_care',
        media: [],
        total_count: 0,
      });
      event('listing', createdId, null, 'draft', 'Listing created', actor);
      return createdId;
    }
    if (listing) {
      const transitions: Record<string, string> = {
        submit_listing_for_review: 'pending_review',
        approve_listing: 'published',
        reject_listing: 'rejected',
        revise_listing: 'draft',
        archive_listing: 'archived',
        edit_listing: 'draft',
      };
      if (name === 'edit_listing') Object.assign(listing, args.p_data);
      if (transitions[name]) {
        const previous = listing.status;
        listing.status = transitions[name];
        listing.version++;
        listing.rejection_reason = name === 'reject_listing' ? reason : undefined;
        event('listing', id, previous, listing.status, reason, actor);
        return;
      }
    }
    if (app) {
      const transitions: Record<string, Application['status']> = {
        start_application_review: 'under_review',
        schedule_application_interview: 'interview',
        approve_application: 'approved',
        reject_application: 'rejected',
        withdraw_application: 'withdrawn',
        complete_placement: 'placement_completed',
        fail_placement: 'placement_failed',
      };
      const next = transitions[name];
      const pet = demo.pets.find((p) => p.animal_id === app.animal_id)!;
      if (name === 'approve_application' && pet.availability !== 'in_care')
        throw new Error('Another application already holds this animal.');
      // Mirrors the server: approval needs every human-review checklist item.
      const checklist = (args.p_checklist ?? {}) as Record<string, boolean>;
      if (name === 'approve_application' && !['home_reviewed', 'care_discussed', 'consent_confirmed', 'interview_completed']
        .every(item => checklist[item] === true))
        throw new Error('Complete all four human-review checklist items.');
      if (next) {
        const previous = app.status;
        app.status = next;
        if (name === 'schedule_application_interview') {
          app.interview_at = String(args.p_interview_at);
          app.interview_details = String(args.p_interview_details);
        }
        if (next === 'approved') pet.availability = 'on_hold';
        if (next === 'placement_completed') {
          pet.availability = 'adopted';
          pet.status = 'archived';
        }
        if (previous === 'approved' && ['withdrawn', 'placement_failed'].includes(next))
          pet.availability = 'in_care';
        event('application', id, previous, next, reason, actor, app.adopter_id);
        return;
      }
    }
    if (report) {
      if (name === 'assign_rescue_report') {
        const assignmentId = Crypto.randomUUID();
        demo.assignments.push({
          id: assignmentId,
          report_id: id,
          volunteer_id: String(args.p_volunteer_id),
          safety_instructions: String(args.p_safety_instructions),
          status: 'offered',
          created_at: new Date().toISOString(),
        });
        event('rescue', id, report.status, 'assigned', reason, actor);
        report.status = 'assigned';
        return assignmentId;
      }
      const next = (
        {
          triage_rescue_report: 'triaged',
          start_rescue_response: 'in_progress',
          resolve_rescue_report: 'resolved',
          close_rescue_report: 'closed',
        } as Record<string, string>
      )[name];
      if (next) {
        event('rescue', id, report.status, next, reason, actor);
        report.status = next;
        report.triage_notes = reason;
        return;
      }
    }
    if (assignment) {
      if (name === 'get_assignment_location')
        return demo.rescues.filter((r) => r.id === assignment.report_id);
      const next = (
        {
          accept_assignment: 'accepted',
          decline_assignment: 'declined',
          complete_assignment: 'completed',
        } as Record<string, string>
      )[name];
      if (next) {
        event('assignment', id, assignment.status, next, reason, actor);
        assignment.status = next;
        const rescue = demo.rescues.find((r) => r.id === assignment.report_id);
        if (rescue)
          rescue.status =
            next === 'accepted' ? 'in_progress' : next === 'declined' ? 'triaged' : 'resolved';
        return;
      }
    }
    if (name === 'request_volunteer_access') {
      // Like the server, keep a snapshot of who asked, so reviewers see a name.
      const snapshot = demo.requests.find(r => r.user_id === actor && r.profile_snapshot)?.profile_snapshot;
      demo.requests.push({
        id: Crypto.randomUUID(),
        user_id: actor,
        profile_snapshot: snapshot,
        organization_id: String(args.p_shelter),
        details: args.p_details as RoleRequest['details'],
        reason,
        status: 'pending',
        created_at: new Date().toISOString(),
      });
      return;
    }
    if (name === 'decide_role_request') {
      const request = demo.requests.find((r) => r.id === id);
      if (request) {
        // Approval is what grants assignment access (see shelterVolunteers); the note is shown to the applicant.
        request.status = args.p_approve ? 'approved' : 'rejected';
        request.decision_reason = reason;
      }
      return;
    }
    if (name === 'set_member_role') {
      const profile = demo.profiles.find((p) => p.id === args.p_user_id);
      if (profile) {
        profile.memberships = profile.memberships?.filter((m) => m.role !== args.p_role);
        if (args.p_grant)
          profile.memberships?.push({ role: args.p_role as import('./types').Role });
      }
      return;
    }
    if (name === 'mark_notification_read') {
      const notification = demo.notifications.find((n) => n.id === id);
      if (notification) notification.read_at = new Date().toISOString();
      return;
    }
    if (name === 'record_assignment_progress' && assignment) {
      // Mirrors the server: progress is an assignment history entry, only while accepted.
      if (assignment.status !== 'accepted') throw new Error('Accept an active assignment before recording progress.');
      event('assignment', id, 'accepted', 'accepted', reason, actor);
      return;
    }
    if (name === 'update_animal_care_record') {
      event('animal', id, null, 'care_record_updated', reason, actor);
      return;
    }
    if (name === 'get_delivery_health') return [{ pending: 0, failed: 0, delivered: 0 }];
    throw new Error('This action is unavailable in the demo.');
  },
  async privateRecord(
    animalId: string,
  ): Promise<{ internal_notes: string; medical_summaries: { notes: string } | null }> {
    if (useDemoData())
      return {
        internal_notes: 'Demo intake record. No real private information.',
        medical_summaries: { notes: 'Care needs are discussed during the interview.' },
      };
    return result(
      requireClient()
        .from('animals')
        .select('internal_notes,medical_summaries(notes)')
        .eq('id', animalId)
        .single(),
    );
  },
  async uploadPhoto(listingId: string, uri: string, alt: string): Promise<void> {
    if (useDemoData()) {
      const listing = demo.pets.find((p) => p.id === listingId);
      if (listing) listing.media.push({ path: '', url: uri, alt_text: alt });
      return;
    }
    const blob = await (await fetch(uri)).blob();
    const { error } = await requireClient().functions.invoke(
      `upload-pet-media?listing_id=${encodeURIComponent(listingId)}&alt=${encodeURIComponent(alt)}`,
      { body: blob, headers: { 'Content-Type': blob.type || 'image/jpeg' } },
    );
    if (error) {
      const body = await error.context?.json?.().catch(() => null);
      throw new Error(body?.error?.message ?? error.message);
    }
  },
};
// Sample-workspace changes made through these calls persist on the device.
persistDemoChanges(api);
function event(
  type: string,
  id: string,
  previous: string | null | undefined,
  next: string,
  reason: string,
  actor = 'demo-staff',
  recipient?: string,
) {
  demo.histories.push({
    id: demo.histories.length + 1,
    entity_type: type,
    entity_id: id,
    actor_id: actor,
    previous_state: previous ?? null,
    new_state: next,
    reason,
    created_at: new Date().toISOString(),
  });
  demo.audit.push({
    id: demo.audit.length + 1,
    actor_id: actor,
    action: next,
    entity_type: type,
    entity_id: id,
    created_at: new Date().toISOString(),
  });
  if (recipient)
    demo.notifications.unshift({
      id: Crypto.randomUUID(),
      user_id: recipient,
      title: 'Application update',
      body: `Your application is now ${next.replaceAll('_', ' ')}.`,
      read_at: null,
      created_at: new Date().toISOString(),
    });
}
