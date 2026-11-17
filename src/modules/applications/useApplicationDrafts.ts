import * as Crypto from 'expo-crypto';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { isDemo,requireClient } from '../../lib/supabase';
import { readDeviceJson,writeDeviceJson } from '../../lib/device-json';
import { demo } from '../pets/demo';
import type { ApplicationInput } from '../pets/schemas';

export type ApplicationDraft={listing_id:string;organization_id:string;pet_name:string;shelter_name?:string;
  answers:Partial<ApplicationInput>;idempotency_key:string;updated_at:string;is_available?:boolean};
export function useApplicationDrafts(){
  const {user,demoDataEnabled}=useAuth();const client=useQueryClient();const sample=isDemo||demoDataEnabled;
  const key=['application-drafts',sample?'demo':'live',user?.id];
  const storageKey=`pawlink.application-drafts.v1.${user?.id}`;
  const query=useQuery({queryKey:key,enabled:!!user,queryFn:async()=>{
    if(sample)return (await readDeviceJson<ApplicationDraft[]>(storageKey)??[]).map(row=>({...row,
      is_available:demo.pets.some(p=>p.id===row.listing_id&&p.status==='published'&&p.availability==='in_care')}));
    const {data,error}=await requireClient().rpc('get_application_drafts');if(error)throw error;
    return data as unknown as ApplicationDraft[];
  }});
  async function saveDraft(listing:string,answers:ApplicationInput){
    if(!user)throw new Error('Start a guest session or sign in.');
    let saved:ApplicationDraft;
    if(sample){
      const rows=await readDeviceJson<ApplicationDraft[]>(storageKey)??[];
      const existing=rows.find(row=>row.listing_id===listing);const pet=demo.pets.find(p=>p.id===listing);
      if(!pet||pet.availability!=='in_care'||pet.status!=='published')throw new Error('This pet is not accepting applications.');
      saved={listing_id:listing,organization_id:pet.shelter_id!,pet_name:pet.name,shelter_name:pet.shelter_name,
        answers,idempotency_key:existing?.idempotency_key??Crypto.randomUUID(),updated_at:new Date().toISOString(),is_available:true};
      await writeDeviceJson(storageKey,[saved,...rows.filter(row=>row.listing_id!==listing)]);
    }else{
      const {data,error}=await requireClient().rpc('save_application_draft',{p_listing:listing,p_answers:answers});if(error)throw error;
      saved=data as unknown as ApplicationDraft;
    }
    client.setQueryData<ApplicationDraft[]>(key,current=>[saved,...(current??[]).filter(row=>row.listing_id!==listing)]);
    return saved;
  }
  async function removeDraft(listing:string){
    if(sample){const current=await readDeviceJson<ApplicationDraft[]>(storageKey)??[];await writeDeviceJson(storageKey,current.filter(row=>row.listing_id!==listing));}
    else{const {error}=await requireClient().rpc('delete_application_draft',{p_listing:listing});if(error)throw error;}
    client.setQueryData<ApplicationDraft[]>(key,current=>(current??[]).filter(row=>row.listing_id!==listing));
  }
  return {...query,saveDraft,removeDraft,workspaceKey:`${sample?'demo':'live'}.${user?.id}`};
}
