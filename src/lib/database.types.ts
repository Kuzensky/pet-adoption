export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.5';
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      adoption_applications: {
        Row: {
          adopter_id: string;
          animal_id: string;
          answers: Json;
          checklist: Json;
          created_at: string;
          id: string;
          idempotency_key: string;
          interview_at: string | null;
          interview_details: string | null;
          listing_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          adopter_id: string;
          animal_id: string;
          answers: Json;
          checklist?: Json;
          created_at?: string;
          id?: string;
          idempotency_key: string;
          interview_at?: string | null;
          interview_details?: string | null;
          listing_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          adopter_id?: string;
          animal_id?: string;
          answers?: Json;
          checklist?: Json;
          created_at?: string;
          id?: string;
          idempotency_key?: string;
          interview_at?: string | null;
          interview_details?: string | null;
          listing_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'adoption_applications_adopter_id_fkey';
            columns: ['adopter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'adoption_applications_animal_id_fkey';
            columns: ['animal_id'];
            isOneToOne: false;
            referencedRelation: 'animals';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'adoption_applications_listing_id_fkey';
            columns: ['listing_id'];
            isOneToOne: false;
            referencedRelation: 'pet_listings';
            referencedColumns: ['id'];
          },
        ];
      };
      animals: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          internal_notes: string;
          name: string;
          organization_id: string;
          status: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          internal_notes?: string;
          name: string;
          organization_id?: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          internal_notes?: string;
          name?: string;
          organization_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'animals_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_events: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          entity_id: string;
          entity_type: string;
          id: number;
          metadata: Json;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id: string;
          entity_type: string;
          id?: never;
          metadata?: Json;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string;
          entity_type?: string;
          id?: never;
          metadata?: Json;
        };
        Relationships: [];
      };
      medical_summaries: {
        Row: {
          animal_id: string;
          notes: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          animal_id: string;
          notes: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          animal_id?: string;
          notes?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'medical_summaries_animal_id_fkey';
            columns: ['animal_id'];
            isOneToOne: true;
            referencedRelation: 'animals';
            referencedColumns: ['id'];
          },
        ];
      };
      memberships: {
        Row: {
          approved_by: string | null;
          created_at: string;
          organization_id: string;
          role: string;
          user_id: string;
        };
        Insert: {
          approved_by?: string | null;
          created_at?: string;
          organization_id?: string;
          role: string;
          user_id: string;
        };
        Update: {
          approved_by?: string | null;
          created_at?: string;
          organization_id?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'memberships_organization_id_fkey';
            columns: ['organization_id'];
            isOneToOne: false;
            referencedRelation: 'organizations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'memberships_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          read_at: string | null;
          title: string;
          user_id: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          read_at?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          read_at?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      organizations: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          singleton: boolean;
        };
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          singleton?: boolean;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          singleton?: boolean;
        };
        Relationships: [];
      };
      pet_listings: {
        Row: {
          age_group: string;
          age_label: string;
          animal_id: string;
          breed: string;
          care_requirements: string;
          vaccination_status: string;
          spay_neuter_status: string;
          microchipped: string;
          health_summary: string;
          health_checked_on: string | null;
          created_at: string;
          description: string;
          id: string;
          name: string;
          published_at: string | null;
          rejection_reason: string | null;
          sex: string;
          size: string;
          species: string;
          status: string;
          temperament: string[];
          version: number;
        };
        Insert: {
          age_group: string;
          age_label: string;
          animal_id: string;
          breed: string;
          care_requirements: string;
          created_at?: string;
          description: string;
          id?: string;
          name: string;
          published_at?: string | null;
          rejection_reason?: string | null;
          sex: string;
          size: string;
          species: string;
          status?: string;
          temperament?: string[];
          version?: number;
        };
        Update: {
          age_group?: string;
          age_label?: string;
          animal_id?: string;
          breed?: string;
          care_requirements?: string;
          created_at?: string;
          description?: string;
          id?: string;
          name?: string;
          published_at?: string | null;
          rejection_reason?: string | null;
          sex?: string;
          size?: string;
          species?: string;
          status?: string;
          temperament?: string[];
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'pet_listings_animal_id_fkey';
            columns: ['animal_id'];
            isOneToOne: true;
            referencedRelation: 'animals';
            referencedColumns: ['id'];
          },
        ];
      };
      pet_media: {
        Row: {
          alt_text: string;
          created_at: string;
          id: string;
          listing_id: string;
          path: string;
          position: number;
        };
        Insert: {
          alt_text: string;
          created_at?: string;
          id?: string;
          listing_id: string;
          path: string;
          position: number;
        };
        Update: {
          alt_text?: string;
          created_at?: string;
          id?: string;
          listing_id?: string;
          path?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'pet_media_listing_id_fkey';
            columns: ['listing_id'];
            isOneToOne: false;
            referencedRelation: 'pet_listings';
            referencedColumns: ['id'];
          },
        ];
      };
      placements: {
        Row: {
          animal_id: string;
          application_id: string;
          completed_at: string;
          completed_by: string;
          handover_notes: string;
          id: string;
        };
        Insert: {
          animal_id: string;
          application_id: string;
          completed_at?: string;
          completed_by: string;
          handover_notes: string;
          id?: string;
        };
        Update: {
          animal_id?: string;
          application_id?: string;
          completed_at?: string;
          completed_by?: string;
          handover_notes?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'placements_animal_id_fkey';
            columns: ['animal_id'];
            isOneToOne: true;
            referencedRelation: 'animals';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'placements_application_id_fkey';
            columns: ['application_id'];
            isOneToOne: true;
            referencedRelation: 'adoption_applications';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string;
          id: string;
          merged_into: string | null;
        };
        Insert: {
          created_at?: string;
          full_name: string;
          id: string;
        };
        Update: {
          created_at?: string;
          full_name?: string;
          id?: string;
        };
        Relationships: [];
      };
      rescue_assignments: {
        Row: {
          assigned_by: string;
          created_at: string;
          id: string;
          report_id: string;
          safety_instructions: string;
          status: string;
          volunteer_id: string;
        };
        Insert: {
          assigned_by: string;
          created_at?: string;
          id?: string;
          report_id: string;
          safety_instructions: string;
          status?: string;
          volunteer_id: string;
        };
        Update: {
          assigned_by?: string;
          created_at?: string;
          id?: string;
          report_id?: string;
          safety_instructions?: string;
          status?: string;
          volunteer_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rescue_assignments_report_id_fkey';
            columns: ['report_id'];
            isOneToOne: false;
            referencedRelation: 'rescue_reports';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rescue_assignments_volunteer_id_fkey';
            columns: ['volunteer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      rescue_reports: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          idempotency_key: string;
          latitude: number | null;
          location_details: string;
          longitude: number | null;
          payload_hash: string;
          reporter_contact: string;
          reporter_id: string | null;
          reporter_name: string;
          status: string;
          triage_notes: string | null;
          updated_at: string;
          urgency: string;
        };
        Insert: {
          created_at?: string;
          description: string;
          id?: string;
          idempotency_key: string;
          latitude?: number | null;
          location_details: string;
          longitude?: number | null;
          payload_hash: string;
          reporter_contact: string;
          reporter_id?: string | null;
          reporter_name: string;
          status?: string;
          triage_notes?: string | null;
          updated_at?: string;
          urgency: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          idempotency_key?: string;
          latitude?: number | null;
          location_details?: string;
          longitude?: number | null;
          payload_hash?: string;
          reporter_contact?: string;
          reporter_id?: string | null;
          reporter_name?: string;
          status?: string;
          triage_notes?: string | null;
          updated_at?: string;
          urgency?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rescue_reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      role_requests: {
        Row: {
          created_at: string;
          decision_reason: string | null;
          id: string;
          reason: string;
          role: string;
          status: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          decision_reason?: string | null;
          id?: string;
          reason: string;
          role?: string;
          status?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          decision_reason?: string | null;
          id?: string;
          reason?: string;
          role?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'role_requests_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      status_history: {
        Row: {
          actor_id: string | null;
          created_at: string;
          entity_id: string;
          entity_type: string;
          id: number;
          new_state: string;
          previous_state: string | null;
          reason: string;
        };
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          entity_id: string;
          entity_type: string;
          id?: never;
          new_state: string;
          previous_state?: string | null;
          reason: string;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string;
          entity_type?: string;
          id?: never;
          new_state?: string;
          previous_state?: string | null;
          reason?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      set_saved_pet: { Args: { p_listing: string; p_saved: boolean }; Returns: undefined };
      get_adoption_journey: { Args: {p_application:string};Returns:Json };
      get_adoption_tasks: { Args: {p_shelter?:string};Returns:Json };
      propose_adoption_appointment: {Args:{p_application:string;p_kind:string;p_starts_at:string;p_details:string;p_key:string};Returns:Json};
      respond_adoption_appointment: {Args:{p_id:string;p_version:number;p_response:string;p_note?:string};Returns:undefined};
      finish_adoption_appointment: {Args:{p_id:string;p_version:number;p_action:string;p_note:string};Returns:undefined};
      acknowledge_adoption_handover: {Args:{p_application:string;p_acknowledgments:Json};Returns:undefined};
      submit_adoption_follow_up: {Args:{p_id:string;p_version:number;p_update:string;p_needs_help:boolean};Returns:undefined};
      review_adoption_follow_up: {Args:{p_id:string;p_version:number;p_response:string};Returns:undefined};
      get_saved_pets: { Args: Record<string, never>; Returns: Json };
      get_my_account_merges: {Args:Record<string,never>;Returns:Json};
      get_shelter_volunteers: { Args: { p_shelter: string }; Returns: Json };
      get_rescue_journey: { Args: { p_id: string }; Returns: Json };
      get_pet_suggestions: { Args: Record<string, never>; Returns: Json };
      get_my_volunteer_work: { Args: Record<string, never>; Returns: Json };
      get_volunteer_request: { Args: {p_id:string}; Returns: Json };
      update_shelter_profile: { Args: {p_shelter:string;p_version:number;p_data:Json}; Returns: Json };
      get_assignment_journey: { Args: { p_id: string }; Returns: Json };
      intake_rescued_animal: { Args: { p_report: string; p_data: Json }; Returns: string };
      get_application_drafts: { Args: Record<string, never>; Returns: Json };
      save_application_draft: { Args: { p_listing: string; p_answers: Json }; Returns: Json };
      delete_application_draft: { Args: { p_listing: string }; Returns: undefined };
      accept_assignment: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      get_conversations: { Args: { p_shelter?: string; p_before?: string }; Returns: Json };
      get_conversation: { Args: { p_id: string }; Returns: Json };
      find_shelter_conversation: { Args: { p_shelter: string; p_customer?: string }; Returns: Json };
      get_conversation_messages: { Args: { p_id: string; p_before?: number }; Returns: Json };
      send_shelter_message: { Args: { p_payload: Json; p_key: string }; Returns: Json };
      mark_conversation_read: { Args: { p_id: string; p_seq: number }; Returns: undefined };
      report_conversation: { Args: { p_id: string; p_reason: string }; Returns: undefined };
      restrict_conversation: { Args: { p_id: string; p_restricted: boolean; p_reason: string }; Returns: undefined };
      assign_conversation: { Args: { p_id: string; p_staff?: string | null }; Returns: undefined };
      get_conversation_reports: { Args: { p_shelter: string }; Returns: Json };
      approve_application: {
        Args: { p_checklist: Json; p_id: string; p_reason: string };
        Returns: undefined;
      };
      approve_listing: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      archive_listing: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      assign_rescue_report: {
        Args: {
          p_id: string;
          p_safety_instructions: string;
          p_volunteer_id: string;
        };
        Returns: string;
      };
      attach_pet_media: {
        Args: {
          p_actor: string;
          p_alt: string;
          p_listing_id: string;
          p_path: string;
        };
        Returns: string;
      };
      authorize_media_upload: {
        Args: { p_actor: string; p_listing_id: string };
        Returns: undefined;
      };
      claim_notification_jobs: {
        Args: { p_limit?: number };
        Returns: {
          body: string;
          id: string;
          lease_token: string;
          recipient: string;
          title: string;
        }[];
      };
      close_rescue_report: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      complete_assignment: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      complete_placement: {
        Args: { p_id: string; p_reason: string; p_acknowledgments?:Json };
        Returns: undefined;
      };
      create_animal_and_listing: { Args: { p_data: Json }; Returns: string };
      decide_role_request: {
        Args: { p_approve: boolean; p_id: string; p_reason: string };
        Returns: undefined;
      };
      decline_assignment: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      edit_listing: {
        Args: {
          p_data: Json;
          p_id: string;
          p_reason: string;
          p_version: number;
        };
        Returns: undefined;
      };
      fail_placement: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      finish_notification_job: {
        Args: {
          p_error?: string;
          p_id: string;
          p_lease_token: string;
          p_success: boolean;
        };
        Returns: undefined;
      };
      get_applications: { Args: {p_shelter?:string}; Returns: Json };
      get_assignment_location: {
        Args: { p_id: string };
        Returns: {
          description: string;
          latitude: number;
          location_details: string;
          longitude: number;
        }[];
      };
      get_delivery_health: {
        Args: { p_shelter?: string };
        Returns: {
          delivered: number;
          failed: number;
          pending: number;
        }[];
      };
      get_public_pets: {
        Args: {
          p_age?: string;
          p_availability?: string;
          p_id?: string;
          p_limit?: number;
          p_page?: number;
          p_search?: string;
          p_sex?: string;
          p_shelter?: string;
          p_size?: string;
          p_species?: string;
        };
        Returns: {
          age_group: string;
          age_label: string;
          animal_id: string;
          availability: string;
          breed: string;
          care_requirements: string;
          description: string;
          id: string;
          media: Json;
          name: string;
          sex: string;
          size: string;
          species: string;
          temperament: string[];
          total_count: number;
          shelter_id: string;
          shelter_name: string;
          vaccination_status: string;
          spay_neuter_status: string;
          microchipped: string;
          health_summary: string;
          health_checked_on: string | null;
        }[];
      };
      create_shelter_invitation: {
        Args: { p_shelter: string; p_role: string; p_email?: string; p_note?: string };
        Returns: Json;
      };
      get_shelter_invitations: {
        Args: { p_shelter: string };
        Returns: {
          id: string; role: string; email: string | null; note: string | null; created_at: string;
          expires_at: string; accepted_at: string | null; accepted_name: string | null;
          revoked_at: string | null; status: string;
        }[];
      };
      revoke_shelter_invitation: { Args: { p_id: string }; Returns: undefined };
      accept_shelter_invitation: { Args: { p_code: string }; Returns: Json };
      get_shelter_members: {
        Args: { p_shelter: string };
        Returns: { user_id: string; full_name: string; roles: string[] }[];
      };
      get_shelters: {
        Args: { p_id?: string };
        Returns: {
          id: string;
          name: string;
          city: string | null;
          address: string | null;
          phone: string | null;
          email: string | null;
          description: string | null;
          photo_url: string | null;
          in_care: number;
          on_hold: number;
        }[];
      };
      update_my_name: { Args: { p_full_name: string }; Returns: undefined };
      get_my_adopter_profile: { Args: Record<string, never>; Returns: Json };
      save_my_adopter_profile: { Args: { p_data: Json; p_complete?: boolean }; Returns: Json };
      ingest_rescue_report: {
        Args: {
          p_data: Json;
          p_payload_hash: string;
          p_rate_key: string;
          p_reporter_id: string;
        };
        Returns: string;
      };
      mark_notification_read: { Args: { p_id: string }; Returns: undefined };
      record_assignment_progress: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      reject_application: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      reject_listing: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      request_volunteer_access: {
        Args: { p_reason: string; p_shelter?: string; p_details?: Json; p_key?: string };
        Returns: string;
      };
      resolve_rescue_report: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      revise_listing: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      run_retention: { Args: never; Returns: undefined };
      schedule_application_interview: {
        Args: {
          p_id: string;
          p_interview_at: string;
          p_interview_details: string;
          p_reason: string;
        };
        Returns: undefined;
      };
      set_member_role: {
        Args: {
          p_shelter?: string;
          p_grant: boolean;
          p_reason: string;
          p_role: string;
          p_user_id: string;
        };
        Returns: undefined;
      };
      start_application_review: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      start_rescue_response: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      submit_application: {
        Args: {
          p_answers: Json;
          p_idempotency_key: string;
          p_listing_id: string;
        };
        Returns: string;
      };
      submit_listing_for_review: {
        Args: { p_id: string; p_reason?: string };
        Returns: undefined;
      };
      triage_rescue_report: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
      update_animal_care_record: {
        Args: {
          p_id: string;
          p_internal_notes: string;
          p_medical_notes: string;
          p_reason: string;
        };
        Returns: undefined;
      };
      withdraw_application: {
        Args: { p_id: string; p_reason: string };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
