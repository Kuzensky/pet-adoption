import type { ChatAttachment, ChatScope, Conversation, ConversationReport, SendMessage, ShelterMessage } from './types';

export type DemoChatData = {
  threads: Conversation[]; messages: ShelterMessage[];
  reads: Record<string, number>; payloads: Record<string, SendMessage>;
  assets:(ChatAttachment & {owner:string;shelter:string;customer:string})[];
  reports:ConversationReport[];
};
export const emptyDemoChat = (): DemoChatData => ({ threads: [], messages: [], reads: {}, payloads: {},assets:[],reports:[] });
export function demoThread(data: DemoChatData, thread: Conversation, scope: ChatScope): Conversation {
  const staffSender = `demo-staff-${thread.organization_id}`;
  const actor = scope.staff ? staffSender : scope.userId;
  const messages = data.messages.filter(m => m.conversation_id === thread.id);
  return { ...thread, last_message: messages.at(-1) ?? null,
    unread_count: messages.filter(m => m.sender_id !== actor && m.seq > (data.reads[`${thread.id}:${actor}`] ?? 0)).length,
    other_read_seq: data.reads[`${thread.id}:${scope.staff ? thread.customer_id : staffSender}`] ?? 0 };
}
export function sendDemoMessage(data: DemoChatData, scope: ChatScope, input: SendMessage, key: string,
  shelter: { id: string; name: string; photo_url: string | null }, newId: () => string): ShelterMessage {
  const customer = input.customer_id ?? scope.userId;
  if (customer !== scope.userId && !scope.staff) throw new Error('Conversation not accessible.');
  const actor = scope.staff ? `demo-staff-${shelter.id}` : scope.userId;
  const retryKey = `${actor}:${key}`;
  const existing = data.messages.find(m => m.client_key === key && m.sender_id === actor);
  if (existing) {
    if (JSON.stringify(data.payloads[retryKey]) !== JSON.stringify(input)) throw new Error('Message retry changed.');
    return existing;
  }
  if ((!input.body.trim()&&!input.attachment_id) || input.body.trim().length > 4000) throw new Error('Enter a message or attach a photo.');
  const attachment=input.attachment_id?data.assets.find(a=>a.id===input.attachment_id&&a.owner===actor&&a.shelter===shelter.id&&a.customer===customer):null;
  if(input.attachment_id&&!attachment)throw new Error('This photo does not belong to this conversation.');
  let thread = data.threads.find(c => c.customer_id === customer && c.organization_id === shelter.id);
  if (!thread) {
    if (scope.staff) throw new Error('The customer has not started a conversation.');
    thread = { id: newId(), organization_id: shelter.id, customer_id: customer, customer_name: scope.name,
      shelter_name: shelter.name, shelter_photo: shelter.photo_url, assigned_staff_id: null, assigned_staff_name: null,
      restricted: false, restriction_reason: null, unread_count: 0, other_read_seq: 0, last_message: null,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    data.threads.push(thread);
  }
  if (thread.restricted && !scope.staff) throw new Error('Messaging is paused for this conversation.');
  const message: ShelterMessage = { id: newId(), seq: (data.messages.at(-1)?.seq ?? 0) + 1,
    conversation_id: thread.id, sender_id: actor, sender_side: scope.staff ? 'shelter' : 'customer',
    sender_name: scope.name, body: input.body.trim(), context_type: input.context_type ?? null,
    context_id: input.context_id ?? null, context_name: null, client_key: key, created_at: new Date().toISOString(),attachment };
  data.messages.push(message); data.payloads[retryKey] = { ...input };
  thread.updated_at = message.created_at;
  return message;
}
