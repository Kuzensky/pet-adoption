import { useCallback } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { isDemo } from '../../lib/supabase';
import { volunteerApi } from './api';
import { errorMessage } from '../pets/api';
import { NativeEmpty, NativeSectionTitle, StatusPill, Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
export function VolunteerJourneyList(){
  const {user,demoDataEnabled}=useAuth();const scope={userId:user?.id??'',demo:isDemo||demoDataEnabled,admin:!!user?.roles.includes('admin')};
  const work=useQuery({queryKey:['volunteer-work',scope.demo?'demo':'live',user?.id],enabled:!!user,queryFn:()=>volunteerApi.work(scope)});
  useFocusEffect(useCallback(()=>{if(user)void work.refetch();},[user?.id,scope.demo]));
  if(!user)return null;
  return <View style={{gap:12}}><NativeSectionTitle title="Volunteering" href="/volunteer" action="Apply to help" />
    {work.isPending?<Text>Loading your volunteer activity…</Text>:work.error?<NativeEmpty title="Volunteer activity unavailable" body={errorMessage(work.error)}><TextAction label="Try again" onPress={()=>void work.refetch()} /></NativeEmpty>:<>
      {!work.data?.requests.length&&!work.data?.assignments.length&&<Text>Apply to a shelter to help with rescue tasks. Guests follow the same review process.</Text>}
      {work.data?.requests.map(request=><Surface key={request.id}><Text style={{fontWeight:'700'}}>{request.shelter_name} · Volunteer request</Text><StatusPill label={request.status} />
        {!!request.decision_reason&&<Text>{request.decision_reason}</Text>}<TextAction label="Open volunteer request" href={{pathname:'/volunteer-requests/[id]',params:{id:request.id}}} /></Surface>)}
      {work.data?.assignments.map(assignment=><Surface key={assignment.id}><Text style={{fontWeight:'700'}}>{assignment.shelter_name} · Rescue task</Text><StatusPill label={assignment.status} />
        <Text>{assignment.status==='offered'?'Review the safety instructions, then accept or decline.':assignment.status==='accepted'?'Open your assignment to view the private location and share progress.':'Open your assignment history.'}</Text>
        <TextAction label="Open rescue assignment" href={{pathname:'/assignments/[id]',params:{id:assignment.id}}} /></Surface>)}
    </>}
  </View>;
}
