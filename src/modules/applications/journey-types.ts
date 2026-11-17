import type { Application, History } from '../pets/types';
export type Appointment = {
  id: string;
  application_id: string;
  organization_id: string;
  adopter_id: string;
  kind: 'interview' | 'meet_pet' | 'handover';
  starts_at: string;
  details: string;
  status:
    'proposed' | 'confirmed' | 'reschedule_requested' | 'declined' | 'cancelled' | 'completed';
  response_note: string;
  version: number;
  created_at: string;
  updated_at: string;
  client_key?: string;
};
export type FollowUp = {
  id: string;
  application_id: string;
  organization_id: string;
  adopter_id: string;
  day_number: 7 | 30;
  due_at: string;
  update_text: string;
  needs_help: boolean;
  responded_at: string | null;
  reviewed_at: string | null;
  response_message: string;
  version: number;
};
export type Handover = {
  acknowledged_at: string;
  completed_at: string | null;
  adopter_acknowledgments: Record<string, boolean>;
};
export type AdoptionJourney = {
  application: Application & {
    shelter_id: string;
    shelter_name: string;
    care_requirements?: string;
    profile_snapshot?: Record<string, unknown>;
  };
  appointments: Appointment[];
  handover: Handover | null;
  follow_ups: FollowUp[];
  history: History[];
};
export type AdoptionTasks = {
  appointments: (Appointment & { pet_name: string; shelter_name: string })[];
  follow_ups: (FollowUp & { pet_name: string; shelter_name: string })[];
};
export type JourneyScope = {
  userId: string;
  name: string;
  demo: boolean;
  staff: boolean;
  shelterId: string | null;
};
