import { useCallback } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { isDemo } from '../../lib/supabase';
import { volunteerApi } from './api';
import { errorMessage } from '../pets/api';
import { NativeEmpty, NativeSectionTitle, TextAction, type Tone } from '../../components/NativeUI';
import { StepGroup } from '../applications/AdoptionNextSteps';
import { useTheme } from '../../lib/appearance';

const cap = (value: string) => { const text = value.replaceAll('_', ' '); return text[0].toUpperCase() + text.slice(1); };
/** Yellow when it needs you, blue when it's going, red when it was turned down, grey when finished. */
const tone = (status: string): Tone => ['offered', 'pending', 'submitted'].includes(status) ? 'softYellow'
  : ['approved', 'accepted', 'in_progress'].includes(status) ? 'softBlue' : ['declined', 'rejected'].includes(status) ? 'softRed' : 'sunken';
import { NativeText as Text } from '../../components/NativeTypography';
export function VolunteerJourneyList(){
  const {c}=useTheme();
  const {user,demoDataEnabled}=useAuth();const scope={userId:user?.id??'',demo:isDemo||demoDataEnabled,admin:!!user?.roles.includes('admin')};
  const work=useQuery({queryKey:['volunteer-work',scope.demo?'demo':'live',user?.id],enabled:!!user,queryFn:()=>volunteerApi.work(scope)});
  useFocusEffect(useCallback(()=>{if(user)void work.refetch();},[user?.id,scope.demo]));
  if(!user)return null;
  return <View style={{gap:12}}><NativeSectionTitle title="Volunteering" href="/volunteer" action="Apply to help" />
    {work.isPending?<Text>Loading your volunteer activity…</Text>:work.error?<NativeEmpty title="Volunteer activity unavailable" body={errorMessage(work.error)}><TextAction label="Try again" onPress={()=>void work.refetch()} /></NativeEmpty>:<>
      {!work.data?.requests.length&&!work.data?.assignments.length&&<Text style={{color:c.ink3}}>Apply to a shelter to help with rescues.</Text>}
      {(work.data?.requests.length || work.data?.assignments.length) ? <StepGroup steps={[
        ...(work.data?.assignments ?? []).map(assignment => ({ key: assignment.id, title: assignment.shelter_name,
          detail: assignment.status === 'offered' ? 'Rescue task · review and reply' : assignment.status === 'accepted' ? 'Rescue task · in progress' : 'Rescue task',
          icon: 'map-pin' as const, href: { pathname: '/assignments/[id]' as const, params: { id: assignment.id } },
          tag: cap(assignment.status), tone: tone(assignment.status) })),
        ...(work.data?.requests ?? []).map(request => ({ key: request.id, title: request.shelter_name ?? 'Shelter',
          detail: request.decision_reason || 'Volunteer request', icon: 'users' as const,
          href: { pathname: '/volunteer-requests/[id]' as const, params: { id: request.id } },
          tag: cap(request.status), tone: tone(request.status) })),
      ]} /> : null}
    </>}
  </View>;
}
