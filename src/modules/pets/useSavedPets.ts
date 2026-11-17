import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { isDemo, requireClient } from '../../lib/supabase';
import { readDeviceJson, writeDeviceJson } from '../../lib/device-json';
import { api } from './api';
import type { Pet } from './types';

export type SavedPet = { listing_id:string;saved_at:string;is_available:boolean;is_listed:boolean;pet:Pet };
export function useSavedPets(){
  const {user,demoDataEnabled}=useAuth();const client=useQueryClient();
  const sample=isDemo||demoDataEnabled;
  const key=['saved-pets',sample?'demo':'live',user?.id];
  const deviceKey=`pawlink.saved-pets.v1.${user?.id}`;
  const query=useQuery({queryKey:key,enabled:!!user,queryFn:async()=>{
    if(sample)return await readDeviceJson<SavedPet[]>(deviceKey)??[];
    const {data,error}=await requireClient().rpc('get_saved_pets');if(error)throw error;
    return data as unknown as SavedPet[];
  }});
  const mutation=useMutation({mutationFn:async({pet,saved}:{pet:Pet;saved:boolean})=>{
    if(!user)throw new Error('Start a guest session or sign in.');
    if(sample){
      const current=await readDeviceJson<SavedPet[]>(deviceKey)??[];
      const next=current.filter(row=>row.listing_id!==pet.id);
      if(saved)next.unshift({listing_id:pet.id,saved_at:new Date().toISOString(),is_available:pet.availability==='in_care',is_listed:true,pet});
      await writeDeviceJson(deviceKey,next);
    }else{
      const {error}=await requireClient().rpc('set_saved_pet',{p_listing:pet.id,p_saved:saved});if(error)throw error;
    }
  },onSuccess:()=>client.invalidateQueries({queryKey:key})});
  return {...query,toggle:mutation,isSaved:(id:string)=>!!query.data?.some(row=>row.listing_id===id)};
}

export async function resolveSavedPhoto(pet:Pet){
  // Public Cloudinary transforms and the existing quarantine rules are shared
  // with catalog rendering. Archived entries retain their saved description.
  return api.publicPetPhoto(pet);
}
