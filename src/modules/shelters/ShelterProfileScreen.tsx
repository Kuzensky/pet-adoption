import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useAuth } from '../auth/provider';
import { api, errorMessage } from '../pets/api';
import type { Shelter } from '../pets/types';
import { demo } from '../pets/demo';
import { isDemo, requireClient } from '../../lib/supabase';
import { shelterProfileSchema, shelterProfileValues, type ShelterProfileInput } from './profile';
import { NativeEmpty, NativePage, NativeTitle, PillButton, Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { NativeField } from '../rescue/fields';
import { useTheme } from '../../lib/appearance';
const fields:{key:keyof ShelterProfileInput;label:string;max:number;multiline?:boolean}[]=[
  {key:'name',label:'Shelter name',max:120},{key:'city',label:'City or municipality',max:80},{key:'address',label:'Public address',max:200},
  {key:'phone',label:'Public contact phone',max:40},{key:'email',label:'Public contact email',max:120},
  {key:'description',label:'About this shelter',max:600,multiline:true},{key:'opening_hours',label:'Opening hours and visit arrangements',max:1000,multiline:true},
  {key:'adoption_requirements',label:'Adoption requirements',max:3000,multiline:true},{key:'adoption_process',label:'How adoption works here',max:3000,multiline:true},
];
export default function ShelterProfileScreen(){
  const {user,activeShelterId,demoDataEnabled}=useAuth();const sample=isDemo||demoDataEnabled;const {c}=useTheme();const cache=useQueryClient();
  const shelterId=sample?(activeShelterId??demo.shelters[0]?.id):activeShelterId;
  const allowed=!!user?.roles.includes('admin');
  const detail=useQuery({queryKey:['shelters',sample?'demo':'live',user?.id,shelterId,'editor'],enabled:allowed&&!!shelterId,queryFn:()=>api.shelters(shelterId!)});
  const info=detail.data?.[0];const [values,setValues]=useState<ShelterProfileInput|null>(null);const [version,setVersion]=useState(0);const [notice,setNotice]=useState('');
  useEffect(()=>{if(info){setValues(shelterProfileValues(info));setVersion(info.profile_version??1);setNotice('');}},[info?.id]);
  const save=useMutation({mutationFn:async()=>{
    if(!values||!shelterId||info?.id!==shelterId)throw new Error('Choose an authorized shelter.');
    const input=shelterProfileSchema.parse({...values,email:values.email.trim()});
    if(sample){const target=demo.shelters.find(s=>s.id===shelterId);if(!target)throw new Error('Sample shelter not found.');
      if((target.profile_version??1)!==version)throw new Error('The profile changed. Reload before saving.');
      Object.assign(target,input,{profile_version:version+1});return {...target,in_care:info.in_care,on_hold:info.on_hold};}
    const result=await requireClient().rpc('update_shelter_profile',{p_shelter:shelterId,p_version:version,p_data:input});if(result.error)throw result.error;
    return result.data as unknown as Shelter;
  },onSuccess:async result=>{setValues(shelterProfileValues(result));setVersion(result.profile_version??1);setNotice('Public shelter details saved.');await cache.invalidateQueries({queryKey:['shelters']});await cache.invalidateQueries({queryKey:['chat']});}});
  if(!allowed||!shelterId)return <NativePage header><NativeEmpty title="Shelter administrator access required" body="Select a shelter where you have administrator access to manage its public details."><TextAction label="Shelter settings" href="/settings" /></NativeEmpty></NativePage>;
  if(detail.isPending)return <NativePage header><Text>Loading shelter details…</Text></NativePage>;
  if(detail.error||!info||!values)return <NativePage header><NativeEmpty title="Shelter unavailable" body={detail.error?errorMessage(detail.error):undefined}><TextAction label="Try again" onPress={()=>void detail.refetch()} /></NativeEmpty></NativePage>;
  return <NativePage header><NativeTitle title="Public shelter profile" eyebrow={info.name} />
    <Text style={{color:c.ink2,lineHeight:22}}>These details appear on your shelter page. Publish accurate contact information, visiting arrangements, and your own adoption requirements.</Text>
    <TextAction label="Switch active shelter" href="/settings" />
    <Surface style={{gap:16}}>{fields.map(field=><NativeField key={field.key} label={field.label} value={values[field.key]} maxLength={field.max} multiline={field.multiline}
      required={field.key==='name'} editable={!save.isPending} autoCapitalize={field.key==='email'?'none':'sentences'} keyboardType={field.key==='email'?'email-address':field.key==='phone'?'phone-pad':'default'}
      onChangeText={text=>setValues(current=>current?{...current,[field.key]:text}:current)} />)}</Surface>
    {!!save.error&&<Text accessibilityRole="alert" style={{color:c.danger}}>{save.error instanceof z.ZodError?save.error.issues[0].message:errorMessage(save.error)}</Text>}
    {!!notice&&<Text accessibilityLiveRegion="polite">{notice}</Text>}
    <PillButton label="Save public shelter details" loading={save.isPending} onPress={()=>save.mutate()} />
    <TextAction label="Reload saved details" onPress={()=>{if(save.isPending)return;void detail.refetch().then(result=>{const saved=result.data?.[0];if(saved){setValues(shelterProfileValues(saved));setVersion(saved.profile_version??1);save.reset();}});}} />
    <TextAction label="View public shelter page" href={{pathname:'/shelters/[id]',params:{id:shelterId}}} />
  </NativePage>;
}
