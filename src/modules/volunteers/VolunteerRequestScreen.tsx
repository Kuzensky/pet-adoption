import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { isDemo } from '../../lib/supabase';
import { volunteerApi } from './api';
import { errorMessage } from '../pets/api';
import { NativeEmpty, NativePage, NativeTitle, PillButton, StatusPill, Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { ActionDialog, type Action } from '../../components/ActionDialog';
export default function VolunteerRequestScreen(){
  const {id}=useLocalSearchParams<{id:string}>();const {user,demoDataEnabled}=useAuth();const cache=useQueryClient();
  const scope={userId:user?.id??'',demo:isDemo||demoDataEnabled,admin:!!user?.roles.includes('admin')};
  const detail=useQuery({queryKey:['volunteer-request',scope.demo?'demo':'live',user?.id,id],enabled:!!user&&!!id,queryFn:()=>volunteerApi.request(scope,id)});
  useFocusEffect(useCallback(()=>{void detail.refetch();},[id,user?.id,scope.demo]));
  const [action,setAction]=useState<Action|null>(null);const value=detail.data;
  if(detail.isPending)return <NativePage header><Text>Loading volunteer request…</Text></NativePage>;
  if(detail.error||!value)return <NativePage header><NativeEmpty title="Volunteer request unavailable" body={errorMessage(detail.error)}><TextAction label="Try again" onPress={()=>void detail.refetch()} /></NativeEmpty></NativePage>;
  const r=value.request;
  return <NativePage header><NativeTitle title="Volunteer request" eyebrow={value.shelter.name} /><StatusPill label={r.status} />
    <Text>Submitted {new Date(r.created_at).toLocaleString()}</Text>
    <Surface><Text style={{fontWeight:'700'}}>Your submitted answers</Text><Text>{r.reason}</Text>
      <Text>Availability: {r.details?.availability||'Not recorded'}</Text><Text>Experience: {r.details?.experience||'Not recorded'}</Text>
      <Text>Contact: {r.details?.contact||'Not recorded'}</Text><Text>Consent: {r.details?.consent?'Agreed':'Not recorded'}</Text>
      {!!r.profile_snapshot?.full_name&&<Text>Submitted as: {r.profile_snapshot.full_name}</Text>}
    </Surface>
    {!!r.decision_reason&&<Surface><Text style={{fontWeight:'700'}}>Shelter decision</Text><Text>{r.decision_reason}</Text></Surface>}
    {r.status==='approved'&&<Text>{value.has_access?'Volunteer access is active at this shelter. Your assignment offers appear in My Journey.':'This request was approved, but volunteer access is currently inactive. Contact the shelter about your access.'}</Text>}
    {r.status==='pending'&&<Text>This shelter will review your availability and experience before offering assignments.</Text>}
    {value.can_manage&&r.status==='pending'&&[true,false].map(approve=><PillButton key={String(approve)} label={approve?'Approve volunteer access':'Reject request'} tone={approve?'primary':'secondary'}
      onPress={()=>setAction({command:'decide_role_request',id:r.id,title:approve?'Approve volunteer request':'Reject volunteer request',args:{p_approve:approve}})} />)}
    <TextAction label="View shelter" href={{pathname:'/shelters/[id]',params:{id:value.shelter.id}}} /><TextAction label="My Journey" href="/activity" />
    <ActionDialog action={action} onClose={()=>{setAction(null);void cache.invalidateQueries({queryKey:['volunteer-request']});void cache.invalidateQueries({queryKey:['volunteer-work']});}} />
  </NativePage>;
}
