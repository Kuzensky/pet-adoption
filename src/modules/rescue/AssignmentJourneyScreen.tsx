import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { isDemo } from '../../lib/supabase';
import { rescueApi } from './api';
import { errorMessage } from '../pets/api';
import { NativeEmpty, NativePage, NativeTitle, PillButton, StatusPill, Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { ActionDialog, type Action } from '../../components/ActionDialog';
import { RescuePhotos } from './RescueJourneyScreen';
export default function AssignmentJourneyScreen() {
  const {id}=useLocalSearchParams<{id:string}>();const {user,demoDataEnabled}=useAuth();const cache=useQueryClient();
  const scope={userId:user?.id??'',demo:isDemo||demoDataEnabled,staff:!!user?.roles.some(r=>['staff','admin'].includes(r))};
  const detail=useQuery({queryKey:['assignment-journey',scope.demo?'demo':'live',user?.id,id],enabled:!!user&&!!id,
    queryFn:()=>rescueApi.assignment(scope,id)});
  useFocusEffect(useCallback(()=>{void detail.refetch();},[id,user?.id,scope.demo]));
  const [action,setAction]=useState<Action|null>(null);const value=detail.data;
  if(detail.isPending)return <NativePage header><Text>Loading assignment…</Text></NativePage>;
  if(detail.error||!value)return <NativePage header><NativeEmpty title="Assignment unavailable" body={errorMessage(detail.error)}><TextAction label="Try again" onPress={()=>void detail.refetch()} /></NativeEmpty></NativePage>;
  const a=value.assignment;
  return <NativePage header><NativeTitle title={`Assignment ${id.slice(0,8).toUpperCase()}`} eyebrow={value.shelter.name} />
    <StatusPill label={a.status} /><Surface><Text style={{fontWeight:'700'}}>Safety instructions</Text><Text>{a.safety_instructions}</Text></Surface>
    {value.location_details ? <Surface><Text style={{fontWeight:'700'}}>Private rescue location</Text><Text>{value.location_details}</Text><Text>{value.description}</Text></Surface>
      : <Text>{a.status==='offered'?'Exact locations and evidence are shared once you accept. Review the safety instructions before deciding.'
        :'This assignment has ended, so its private location and evidence are no longer shared.'}</Text>}
    <RescuePhotos photos={value.photos} refresh={()=>void detail.refetch()} />
    <TextAction label="Refresh assignment" onPress={()=>void detail.refetch()} />
    {a.volunteer_id===user?.id&&(a.status==='offered'?['accept','decline']:a.status==='accepted'?['progress','complete']:[]).map(command=>
      <PillButton key={command} label={command==='accept'?'Accept assignment':command==='decline'?'Decline assignment':command==='progress'?'Share progress':'Complete task'}
        tone={command==='decline'?'secondary':'primary'} onPress={()=>setAction({command:command==='progress'?'record_assignment_progress':`${command}_assignment`,id:a.id,title:`${command} rescue assignment`})} />)}
    {value.can_manage&&<TextAction label="Open rescue report" href={{pathname:'/rescues/[id]',params:{id:a.report_id}}} />}
    <Surface><Text style={{fontWeight:'700'}}>Assignment history</Text>{value.history.map(event=><View key={event.id} style={{gap:4}}><Text>{event.new_state} · {new Date(event.created_at).toLocaleString()}</Text><Text>{event.reason}</Text></View>)}</Surface>
    <ActionDialog action={action} onClose={()=>{setAction(null);void cache.invalidateQueries({queryKey:['assignment-journey']});}} />
  </NativePage>;
}
