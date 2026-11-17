import * as Crypto from 'expo-crypto';
import { Directory,File,Paths } from 'expo-file-system';
import { requireClient } from '../../lib/supabase';
import type { Database } from '../../lib/database.types';
import { readDeviceJson, writeDeviceJson } from '../../lib/device-json';
import { demo } from '../pets/demo';
import { demoThread, emptyDemoChat, sendDemoMessage, type DemoChatData } from './demo';
import type { ChatAttachment, ChatScope, Conversation, ConversationReport, SendMessage, ShelterMessage } from './types';

const stores = new Map<string, Promise<DemoChatData>>();
const writes = new Map<string, Promise<unknown>>();
/** Drops cached sample conversations so a reset or new sample dataset is read fresh. */
export function forgetDemoChatCache() {
  stores.clear();
}
const keyFor = (scope: ChatScope) => `pawlink.chat-demo.${scope.userId.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
async function sample(scope: ChatScope) {
  const key = keyFor(scope);
  if (!stores.has(key)) stores.set(key, readDeviceJson<DemoChatData>(key).then(value => ({...emptyDemoChat(),...value})));
  return (await stores.get(key))!;
}
async function saveSample(scope: ChatScope, data: DemoChatData) {
  const key = keyFor(scope);
  const previous = writes.get(key) ?? Promise.resolve();
  const value = JSON.parse(JSON.stringify(data)) as DemoChatData;
  const operation = previous.catch(() => {}).then(() => writeDeviceJson(key, value));
  writes.set(key, operation);
  await operation;
}
async function rpc<T>(name: keyof Database['public']['Functions'], args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await requireClient().rpc(name, args as never);
  if (error) throw error;
  return data as T;
}
function allowed(c: Conversation, scope: ChatScope) {
  return scope.staff || c.customer_id === scope.userId;
}
async function signMessage(message:ShelterMessage):Promise<ShelterMessage> {
  if(!message.attachment)return message;
  const {data,error}=await requireClient().storage.from('chat-attachments').createSignedUrl(message.attachment.path,900);
  return {...message,attachment:{...message.attachment,url:error?undefined:data?.signedUrl}};
}
export const chatApi = {
  async addDemoAdoptionUpdate(scope:ChatScope,shelterId:string,customerId:string,applicationId:string,body:string){
    if(!scope.demo)throw new Error('Sample updates cannot write live messages.');
    const data=await sample(scope);const shelter=demo.shelters.find(s=>s.id===shelterId);
    if(!shelter)throw new Error('Sample shelter not found.');
    const message=sendDemoMessage(data,{...scope,userId:customerId,staff:false},
      {shelter_id:shelterId,body,context_type:'application',context_id:applicationId},Crypto.randomUUID(),shelter,Crypto.randomUUID);
    Object.assign(message,{sender_id:null,sender_side:'system',sender_name:'Adoption update'});
    await saveSample(scope,data);
  },
  async inbox(scope: ChatScope, shelter?: string, before?: string): Promise<Conversation[]> {
    if (!scope.demo) return rpc('get_conversations', { ...(shelter ? { p_shelter: shelter } : {}), ...(before ? { p_before: before } : {}) });
    const data = await sample(scope);
    return data.threads.filter(c => shelter ? scope.staff && c.organization_id === shelter : c.customer_id === scope.userId)
      .filter(c => !before || c.updated_at < before).sort((a,b) => b.updated_at.localeCompare(a.updated_at)).slice(0,40).map(c => demoThread(data,c,scope));
  },
  async thread(scope: ChatScope, id: string): Promise<Conversation> {
    if (!scope.demo) return rpc('get_conversation', { p_id: id });
    const data = await sample(scope); const value = data.threads.find(c => c.id === id);
    if (!value || !allowed(value,scope)) throw new Error('Conversation not accessible.');
    return demoThread(data,value,scope);
  },
  async find(scope: ChatScope, shelter: string, customer?: string): Promise<Conversation | null> {
    if (!scope.demo) return rpc('find_shelter_conversation', { p_shelter: shelter, ...(customer ? { p_customer: customer } : {}) });
    const data = await sample(scope);
    const value = data.threads.find(c => c.organization_id === shelter && c.customer_id === (customer ?? scope.userId));
    if (value && !allowed(value,scope)) throw new Error('Conversation not accessible.');
    return value ? demoThread(data,value,scope) : null;
  },
  async messages(scope: ChatScope, id: string, before?: number): Promise<ShelterMessage[]> {
    if (!scope.demo) return Promise.all((await rpc<ShelterMessage[]>('get_conversation_messages', { p_id: id, ...(before ? { p_before: before } : {}) })).map(signMessage));
    await chatApi.thread(scope,id);
    return (await sample(scope)).messages.filter(m => m.conversation_id === id && (!before || m.seq < before)).slice(-50);
  },
  async send(scope: ChatScope, payload: SendMessage, key: string): Promise<ShelterMessage> {
    if (!scope.demo) return signMessage(await rpc('send_shelter_message', { p_payload: payload, p_key: key }));
    const data = await sample(scope);
    const shelter = demo.shelters.find(s => s.id === payload.shelter_id);
    if (!shelter) throw new Error('Shelter not found.');
    if (payload.context_type === 'listing' && !demo.pets.some(p => p.id === payload.context_id && p.shelter_id === shelter.id))
      throw new Error('This pet does not belong to this shelter.');
    const result = sendDemoMessage(data,scope,payload,key,shelter,() => Crypto.randomUUID());
    if (payload.context_type === 'listing') result.context_name = demo.pets.find(p => p.id === payload.context_id)?.name ?? null;
    await saveSample(scope,data); return result;
  },
  async read(scope: ChatScope, id: string, seq: number): Promise<void> {
    if (!scope.demo) return rpc('mark_conversation_read', { p_id: id, p_seq: seq });
    const thread = await chatApi.thread(scope,id); const data = await sample(scope);
    const actor = scope.staff ? `demo-staff-${thread.organization_id}` : scope.userId;
    data.reads[`${id}:${actor}`] = Math.max(data.reads[`${id}:${actor}`] ?? 0,seq); await saveSample(scope,data);
  },
  async report(scope: ChatScope, id: string, reason: string): Promise<void> {
    if (scope.demo) {
      await chatApi.thread(scope,id);if(reason.trim().length<5)throw new Error('Provide a reason.');
      const data=await sample(scope);data.reports.push({id:Crypto.randomUUID(),conversation_id:id,reporter_id:scope.userId,reason:reason.trim(),created_at:new Date().toISOString()});
      await saveSample(scope,data);return;
    }
    return rpc('report_conversation', { p_id:id, p_reason:reason });
  },
  async reports(scope:ChatScope,shelter:string):Promise<ConversationReport[]> {
    if(!scope.demo)return rpc('get_conversation_reports',{p_shelter:shelter});
    if(!scope.staff)throw new Error('Staff access required.');
    const data=await sample(scope);
    return data.reports.filter(r=>data.threads.some(c=>c.id===r.conversation_id&&c.organization_id===shelter))
      .map(r=>({...r,customer_name:data.threads.find(c=>c.id===r.conversation_id)?.customer_name}));
  },
  async upload(scope:ChatScope,shelter:string,customer:string,uri:string,alt:string):Promise<ChatAttachment> {
    if(scope.demo) {
      const source=new File(uri);
      if(source.size>5*1024*1024)throw new Error('Use a photo smaller than 5 MB.');
      const directory=new Directory(Paths.document,'pawlink-demo-chat',scope.userId.replace(/[^a-zA-Z0-9_-]/g,'_'));
      directory.create({idempotent:true,intermediates:true});
      const id=Crypto.randomUUID(),target=new File(directory,`${id}${source.extension.toLowerCase()==='.png'?'.png':'.jpg'}`);
      await source.copy(target);
      const attachment={id,path:target.uri,url:target.uri,alt_text:alt};
      const data=await sample(scope);data.assets.push({...attachment,owner:scope.staff?`demo-staff-${shelter}`:scope.userId,shelter,customer});
      await saveSample(scope,data);return attachment;
    }
    const body=await (await fetch(uri)).blob();
    const {data,error}=await requireClient().functions.invoke(`upload-chat-media?shelter=${encodeURIComponent(shelter)}&customer=${encodeURIComponent(customer)}&alt=${encodeURIComponent(alt)}`,
      {body,headers:{'Content-Type':body.type||'image/jpeg'}});
    if(error){const response=await error.context?.json?.().catch(()=>null);throw new Error(response?.error?.message??error.message);}
    const attachment=data as ChatAttachment;
    return (await signMessage({attachment} as ShelterMessage)).attachment!;
  },
  async restrict(scope: ChatScope, id: string, restricted: boolean, reason: string): Promise<void> {
    if (!scope.demo) return rpc('restrict_conversation', { p_id:id, p_restricted:restricted, p_reason:reason });
    if (!scope.staff) throw new Error('Staff access required.');
    const data = await sample(scope); const thread = data.threads.find(c => c.id===id);
    if (!thread) throw new Error('Conversation not found.');
    thread.restricted=restricted; thread.restriction_reason=reason; await saveSample(scope,data);
  },
  async assign(scope: ChatScope, id: string, staffId: string | null): Promise<void> {
    if (!scope.demo) return rpc('assign_conversation', { p_id:id, p_staff:staffId });
    const data=await sample(scope); const thread=data.threads.find(c=>c.id===id);
    if (!scope.staff || !thread) throw new Error('Conversation not accessible.');
    thread.assigned_staff_id=staffId; thread.assigned_staff_name=staffId ? scope.name : null; await saveSample(scope,data);
  },
};
