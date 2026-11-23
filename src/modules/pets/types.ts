import type { PublicHealth } from './health';
export type Role = 'adopter' | 'volunteer' | 'staff' | 'admin';
export type Pet = PublicHealth & {
  id: string;
  animal_id: string;
  name: string;
  species: 'dog' | 'cat' | 'other';
  breed: string;
  age_group: 'baby' | 'young' | 'adult' | 'senior';
  age_label: string;
  size: 'small' | 'medium' | 'large';
  sex: 'female' | 'male' | 'unknown';
  description: string;
  temperament: string[];
  care_requirements: string;
  availability: 'in_care' | 'on_hold' | 'adopted';
  media: { path: string; alt_text: string; url?: string }[];
  total_count: number;
  status?: string;
  version?: number;
  rejection_reason?: string;
  /** The shelter caring for this pet (missing before the multi-shelter migration). */
  shelter_id?: string;
  shelter_name?: string;
};
/** A shelter and how many of its published animals are in care or on hold. */
export type Shelter = {
  opening_hours?: string;
  adoption_requirements?: string;
  adoption_process?: string;
  profile_version?: number;
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  description: string | null;
  /** Photo of the shelter (https), or null to use its animals' photos. */
  photo_url: string | null;
  in_care: number;
  on_hold: number;
};
export type Filters = {
  search?: string;
  species?: string;
  age?: string;
  size?: string;
  sex?: string;
  availability?: string;
  /** Only pets cared for by this shelter. */
  shelter?: string;
  page?: number;
};
export type ApplicationStatus =
  | 'submitted'
  | 'under_review'
  | 'interview'
  | 'approved'
  | 'placement_completed'
  | 'rejected'
  | 'withdrawn'
  | 'placement_failed';
export type Application = {
  id: string;
  animal_id: string;
  listing_id: string;
  adopter_id: string;
  status: ApplicationStatus;
  answers: {
    home: string;
    experience: string;
    care_plan: string;
    contact: string;
    consent: boolean;
  };
  checklist: Record<string, boolean>;
  interview_at: string | null;
  interview_details: string | null;
  created_at: string;
  updated_at: string;
  pet_name?: string;
};
export type History = {
  id: number;
  entity_type: string;
  entity_id: string;
  actor_id: string | null;
  previous_state: string | null;
  new_state: string;
  reason: string;
  created_at: string;
};
export type Rescue = {
  intake_listing_id?: string | null;
  organization_id?: string;
  id: string;
  reporter_id: string | null;
  reporter_name: string;
  reporter_contact: string;
  description: string;
  location_details: string;
  urgency: string;
  status: string;
  triage_notes?: string;
  created_at: string;
};
export type Assignment = {
  id: string;
  report_id: string;
  volunteer_id: string;
  safety_instructions: string;
  status: string;
  created_at: string;
};
export type Notification = {
  reminder_appointment_id?: string | null;
  id: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
  user_id: string;
  target_type?: string | null;
  target_id?: string | null;
};
export type Profile = { id: string; full_name: string; memberships?: { role: Role }[] };
export type RoleRequest = {
  shelter_name?: string;
  has_access?: boolean;
  profile_snapshot?: { full_name?: string; age?: number; city?: string };
  organization_id?: string;
  details?: { availability?: string; experience?: string; contact?: string; consent?: boolean };
  decision_reason?: string | null;
  id: string;
  user_id: string;
  reason: string;
  status: string;
  created_at: string;
};
export type Audit = {
  id: number;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
};
