import * as Crypto from 'expo-crypto';
import { api } from '../pets/api';
import { demo, clone } from '../pets/demo';
import { requireClient } from '../../lib/supabase';
import { readDeviceJson, writeDeviceJson } from '../../lib/device-json';
import { chatApi } from '../chat/api';
import type {
  AdoptionJourney,
  AdoptionTasks,
  Appointment,
  FollowUp,
  JourneyScope,
} from './journey-types';
import { persistDemoChanges } from '../pets/demo-dataset';

const key = (scope: JourneyScope) => `pawlink.demo-journeys.v1.${scope.userId}`;
async function samples(scope: JourneyScope) {
  return (await readDeviceJson<Record<string, AdoptionJourney>>(key(scope))) ?? {};
}
export const journeyApi = {
  async get(scope: JourneyScope, id: string): Promise<AdoptionJourney> {
    if (!scope.demo) {
      const { data, error } = await requireClient().rpc('get_adoption_journey', {
        p_application: id,
      });
      if (error) throw error;
      return data as unknown as AdoptionJourney;
    }
    const states = await samples(scope);
    let app = demo.applications.find((a) => a.id === id) ?? states[id]?.application;
    if (!app || (!scope.staff && app.adopter_id !== scope.userId))
      throw new Error('Application not accessible.');
    if (!demo.applications.some((a) => a.id === id)) demo.applications.push(app);
    const pet = demo.pets.find((p) => p.animal_id === app.animal_id);
    const shelter = demo.shelters.find((s) => s.id === pet?.shelter_id);
    if (!shelter) throw new Error('Shelter not found.');
    const journey: AdoptionJourney = {
      ...(states[id] ?? { appointments: [], handover: null, follow_ups: [], history: [] }),
      application: {
        ...app,
        shelter_id: shelter.id,
        shelter_name: shelter.name,
        care_requirements: pet?.care_requirements,
      },
      history: clone(demo.histories.filter((h) => h.entity_id === id)),
    };
    if (app.interview_at && !journey.appointments.length) {
      const now = new Date().toISOString();
      journey.appointments.push({
        id: Crypto.randomUUID(),
        application_id: id,
        organization_id: shelter.id,
        adopter_id: app.adopter_id,
        kind: 'interview',
        starts_at: app.interview_at,
        details: app.interview_details ?? 'Meet at the shelter reception.',
        status: 'proposed',
        response_note: '',
        version: 1,
        created_at: now,
        updated_at: now,
      });
      states[id] = journey;
      await writeDeviceJson(key(scope), states);
    }
    return clone(journey);
  },
  async tasks(scope: JourneyScope, shelter?: string): Promise<AdoptionTasks> {
    if (!scope.demo) {
      const { data, error } = await requireClient().rpc(
        'get_adoption_tasks',
        shelter ? { p_shelter: shelter } : {},
      );
      if (error) throw error;
      return data as unknown as AdoptionTasks;
    }
    const states = await samples(scope);
    const visible = Object.values(states).filter((j) =>
      shelter
        ? scope.staff && j.application.shelter_id === shelter
        : j.application.adopter_id === scope.userId,
    );
    return {
      appointments: visible.flatMap((j) =>
        j.appointments
          .filter((a) => ['proposed', 'confirmed', 'reschedule_requested'].includes(a.status))
          .map((a) => ({
            ...a,
            pet_name: j.application.pet_name ?? 'Pet',
            shelter_name: j.application.shelter_name,
          })),
      ),
      follow_ups: visible.flatMap((j) =>
        j.follow_ups
          .filter((f) => !f.reviewed_at)
          .map((f) => ({
            ...f,
            pet_name: j.application.pet_name ?? 'Pet',
            shelter_name: j.application.shelter_name,
          })),
      ),
    };
  },
  async command(
    scope: JourneyScope,
    applicationId: string,
    name: string,
    args: Record<string, unknown>,
  ) {
    if (!scope.demo) return api.command(name, args, scope.userId);
    const state = await samples(scope);
    const journey = await journeyApi.get(scope, applicationId);
    const app = journey.application;
    const now = new Date().toISOString();
    let text = '';
    const requireStaff = () => {
      if (!scope.staff) throw new Error('Shelter staff access required.');
    };
    const requireOwner = () => {
      if (app.adopter_id !== scope.userId) throw new Error('This is another adopter’s journey.');
    };
    const appointment = journey.appointments.find((a) => a.id === args.p_id);
    const follow = journey.follow_ups.find((f) => f.id === args.p_id);
    if (name === 'propose_adoption_appointment') {
      requireStaff();
      const existing = journey.appointments.find((a) => a.client_key === args.p_key);
      if (existing) {
        if (
          existing.kind !== args.p_kind ||
          existing.starts_at !== args.p_starts_at ||
          existing.details !== args.p_details
        )
          throw new Error('Appointment retry changed.');
        return existing;
      }
      if (
        args.p_kind === 'handover'
          ? app.status !== 'approved'
          : !['under_review', 'interview'].includes(app.status)
      )
        throw new Error('This application is not ready for that appointment.');
      if (
        Date.parse(String(args.p_starts_at)) <= Date.now() ||
        !Number.isFinite(Date.parse(String(args.p_starts_at))) ||
        String(args.p_details).trim().length < 10
      )
        throw new Error('Enter a future time and meeting instructions.');
      for (const a of journey.appointments)
        if (['proposed', 'confirmed', 'reschedule_requested'].includes(a.status)) {
          a.status = 'cancelled';
          a.version++;
          a.response_note = 'Replaced by a new shelter proposal.';
        }
      const proposed: Appointment = {
        id: Crypto.randomUUID(),
        application_id: applicationId,
        organization_id: app.shelter_id,
        adopter_id: app.adopter_id,
        kind: args.p_kind as Appointment['kind'],
        starts_at: String(args.p_starts_at),
        details: String(args.p_details),
        status: 'proposed',
        response_note: '',
        version: 1,
        created_at: now,
        updated_at: now,
        client_key: String(args.p_key),
      };
      journey.appointments.unshift(proposed);
      if (proposed.kind !== 'handover') {
        await api.command(
          'schedule_application_interview',
          {
            p_id: applicationId,
            p_reason: 'Meeting proposed by the shelter',
            p_interview_at: proposed.starts_at,
            p_interview_details: proposed.details,
          },
          scope.userId,
        );
        app.status = 'interview';
        app.interview_at = proposed.starts_at;
        app.interview_details = proposed.details;
      }
      text = 'The shelter proposed an appointment. Please review the time and instructions.';
    } else if (name === 'respond_adoption_appointment' || name === 'finish_adoption_appointment') {
      if (!appointment || appointment.version !== args.p_version)
        throw new Error('The appointment changed. Refresh before responding.');
      if (name === 'respond_adoption_appointment') {
        requireOwner();
        if (
          !['proposed', 'confirmed'].includes(appointment.status) ||
          Date.parse(appointment.starts_at) <= Date.now()
        )
          throw new Error('Ask the shelter for a new appointment.');
        const next = {
          confirm: 'confirmed',
          decline: 'declined',
          request_reschedule: 'reschedule_requested',
        }[String(args.p_response)];
        if (!next || (next !== 'confirmed' && String(args.p_note ?? '').trim().length < 5))
          throw new Error('Explain your response.');
        appointment.status = next as Appointment['status'];
      } else {
        requireStaff();
        if (args.p_action === 'completed' && appointment.status !== 'confirmed')
          throw new Error('The adopter must confirm first.');
        appointment.status = args.p_action as Appointment['status'];
      }
      appointment.response_note = String(args.p_note ?? '');
      appointment.version++;
      appointment.updated_at = now;
      text = `Appointment ${appointment.status.replaceAll('_', ' ')}.`;
    } else if (name === 'acknowledge_adoption_handover') {
      requireOwner();
      if (app.status !== 'approved') throw new Error('Your application must be approved first.');
      const ack = args.p_acknowledgments as Record<string, boolean>;
      if (
        !['care_received', 'support_understood', 'ready_for_handover'].every(
          (k) => ack?.[k] === true,
        )
      )
        throw new Error('Complete all handover acknowledgments.');
      journey.handover ??= {
        acknowledged_at: now,
        completed_at: null,
        adopter_acknowledgments: ack,
      };
      text = 'The adopter acknowledged care information and readiness for handover.';
    } else if (name === 'submit_adoption_follow_up' || name === 'review_adoption_follow_up') {
      if (!follow || follow.version !== args.p_version)
        throw new Error('The follow-up changed. Refresh first.');
      if (name === 'submit_adoption_follow_up') {
        requireOwner();
        if (Date.parse(follow.due_at) > Date.now())
          throw new Error('This check-in is not due yet.');
        if (String(args.p_update).trim().length < 10)
          throw new Error('Please share a little more about how your pet is settling in.');
        Object.assign(follow, {
          update_text: String(args.p_update),
          needs_help: !!args.p_needs_help,
          responded_at: now,
          reviewed_at: null,
          response_message: '',
        });
        text = `The adopter shared their day ${follow.day_number} check-in${follow.needs_help ? ' and requested support.' : '.'}`;
      } else {
        requireStaff();
        if (!follow.responded_at || String(args.p_response).trim().length < 5)
          throw new Error('Respond to the adopter’s submitted check-in.');
        Object.assign(follow, { reviewed_at: now, response_message: String(args.p_response) });
        text = `The shelter reviewed the day ${follow.day_number} check-in.`;
      }
      follow.version++;
    } else {
      if (name !== 'withdraw_application') requireStaff();
      else requireOwner();
      if (name === 'complete_placement') {
        const ack = args.p_acknowledgments as Record<string, boolean>;
        if (
          !journey.handover ||
          !['identity_checked', 'care_discussed', 'records_shared', 'adopter_acknowledged'].every(
            (k) => ack?.[k] === true,
          )
        )
          throw new Error('Both adopter and staff must acknowledge handover.');
      }
      await api.command(name, args, scope.userId);
      Object.assign(
        app,
        demo.applications.find((a) => a.id === applicationId),
      );
      if (['withdrawn', 'rejected', 'placement_failed', 'placement_completed'].includes(app.status))
        for (const a of journey.appointments)
          if (['proposed', 'confirmed', 'reschedule_requested'].includes(a.status)) {
            a.status =
              app.status === 'placement_completed' && a.kind === 'handover'
                ? 'completed'
                : 'cancelled';
            a.version++;
          }
      if (name === 'complete_placement') {
        journey.handover!.completed_at = now;
        journey.follow_ups = ([7, 30] as const).map(
          (day) =>
            ({
              id: Crypto.randomUUID(),
              application_id: applicationId,
              organization_id: app.shelter_id,
              adopter_id: app.adopter_id,
              day_number: day,
              due_at: new Date(Date.now() + day * 86400000).toISOString(),
              update_text: '',
              needs_help: false,
              responded_at: null,
              reviewed_at: null,
              response_message: '',
              version: 1,
            }) satisfies FollowUp,
        );
      }
      text = `Application ${app.status.replaceAll('_', ' ')}: ${String(args.p_reason ?? '')}`;
    }
    state[applicationId] = journey;
    await writeDeviceJson(key(scope), state);
    if (text)
      await chatApi.addDemoAdoptionUpdate(
        scope,
        app.shelter_id,
        app.adopter_id,
        applicationId,
        text,
      );
  },
};
// Sample-workspace changes made through these calls persist on the device.
persistDemoChanges(journeyApi);
