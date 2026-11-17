export type MessageContext = { type: 'listing' | 'application' | 'rescue' | 'appointment'; id: string };
export type ChatAttachment = { id:string;path:string;alt_text:string;url?:string };
export type ShelterMessage = {
  id: string; seq: number; conversation_id: string; sender_id: string | null;
  sender_side: 'customer' | 'shelter' | 'system'; sender_name: string;
  body: string; context_type: MessageContext['type'] | null; context_id: string | null;
  context_name: string | null; client_key: string | null; created_at: string;
  context_application_id?:string;
  attachment?: ChatAttachment | null;
};
export type Conversation = {
  id: string; organization_id: string; customer_id: string; customer_name: string;
  shelter_name: string; shelter_photo: string | null; assigned_staff_id: string | null;
  assigned_staff_name: string | null; restricted: boolean; restriction_reason: string | null;
  unread_count: number; other_read_seq: number; last_message: ShelterMessage | null;
  created_at: string; updated_at: string;
};
export type SendMessage = {
  shelter_id: string; customer_id?: string; body: string;
  context_type?: MessageContext['type']; context_id?: string;
  attachment_id?: string;
};
export type ConversationReport = {id:string;conversation_id:string;reporter_id:string;reason:string;created_at:string;customer_name?:string};
export type ChatScope = { userId: string; name: string; demo: boolean; staff: boolean };
