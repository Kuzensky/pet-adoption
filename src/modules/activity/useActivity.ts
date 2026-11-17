import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { api } from '../pets/api';

/** Private activity is fetched only after authentication; server RLS remains authoritative. */
export function useActivity() {
  const { user,demoDataEnabled } = useAuth();
  const cache=useQueryClient();
  useFocusEffect(useCallback(()=>{
    if(!user)return;
    const refresh=()=>{for(const key of ['applications','rescues','notifications','volunteer-work'])void cache.invalidateQueries({queryKey:[key]});};
    refresh();const subscription=AppState.addEventListener('change',state=>{if(state==='active')refresh();});
    return ()=>subscription.remove();
  },[user?.id,demoDataEnabled,cache]));
  const enabled = !!user;
  const applications = useQuery({ queryKey: ['applications',demoDataEnabled?'demo':'live',user?.id], queryFn: ()=>api.applications(), enabled });
  const rescues = useQuery({ queryKey: ['rescues', demoDataEnabled?'demo':'live', user?.id], queryFn: () => api.rescues(), enabled });
  const notifications = useQuery({ queryKey: ['notifications', demoDataEnabled?'demo':'live', user?.id], queryFn: api.notifications, enabled });
  return {
    user, applications, rescues, notifications,
    myApplications: applications.data?.filter(item => item.adopter_id === user?.id) ?? [],
    myReports: rescues.data?.filter(item => item.reporter_id === user?.id) ?? [],
    myNotifications: notifications.data?.filter(item => item.user_id === user?.id) ?? [],
  };
}
