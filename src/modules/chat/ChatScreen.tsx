import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { api, errorMessage } from '../pets/api';
import { NativeEmpty, NativePage, NativeTitle, PillButton, Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { useTheme } from '../../lib/appearance';
import { Shimmer } from '../../components/fx';
import { chatApi } from './api';
import { useAccessRefresh, useChatRealtime, useChatScope } from './useChat';

export default function ChatScreen() {
  const { user, activeShelterId, demoDataEnabled } = useAuth();
  const params = useLocalSearchParams<{ staff?: string }>();
  const [shelterView,setShelterView] = useState(params.staff==='1');
  useEffect(()=>{setShelterView(params.staff==='1');},[params.staff]);
  const [showReports,setShowReports] = useState(false);
  const canStaff = !!user?.roles.some(r => r==='staff' || r==='admin');
  const staff = shelterView && canStaff;
  // The inbox follows the workspace's active shelter (a sample shelter in the Project demo).
  const shelter = staff ? activeShelterId ?? undefined : undefined;
  const shelters = useQuery({ queryKey: ['shelters', demoDataEnabled ? 'demo' : 'live'], queryFn: () => api.shelters(), enabled: staff });
  const shelterName = shelters.data?.find(s => s.id === shelter)?.name;
  const { scope,key } = useChatScope(staff);
  const { c } = useTheme();
  const query = useInfiniteQuery({ queryKey:[...key,'inbox',shelter], enabled:!!user && (!staff || !!shelter),
    initialPageParam:undefined as string|undefined,
    queryFn:({pageParam}) => chatApi.inbox(scope,shelter,pageParam),
    getNextPageParam:last => last.length===40 ? last.at(-1)?.updated_at : undefined });
  useChatRealtime(scope);
  useAccessRefresh(query.error, staff);
  const reports=useQuery({queryKey:[...key,'reports',shelter],enabled:staff&&!!shelter&&showReports,
    queryFn:()=>chatApi.reports(scope,shelter!)});
  const threads = [...new Map(query.data?.pages.flat().map(thread=>[thread.id,thread]) ?? []).values()];
  return <NativePage safeTop>
    <NativeTitle title="Messages" eyebrow={staff ? 'SHELTER INBOX' : 'YOUR SHELTER CONVERSATIONS'} />
    <Text style={{ color:c.ink2,fontSize:15,lineHeight:22 }}>Talk with the people caring for each pet. Every shelter has its own conversation.</Text>
    {canStaff && <PillButton tone="secondary" label={staff ? 'My conversations' : 'Open shelter inbox'} onPress={()=>setShelterView(!shelterView)} />}
    {staff&&user?.roles.includes('admin')&&<TextAction label={showReports?'Hide reported conversations':'Reported conversations'} onPress={()=>setShowReports(!showReports)}/>}
    {staff&&showReports&&<View style={{gap:12}}>
      {reports.error&&<Text accessibilityRole="alert" style={{color:c.danger}}>{errorMessage(reports.error)}</Text>}
      {reports.data?.map(report=><Surface key={report.id} style={{gap:8}}><Text style={{fontWeight:'700'}}>{report.customer_name}</Text><Text>{report.reason}</Text>
        <TextAction label="Review conversation" href={{pathname:'/messages/[id]',params:{id:report.conversation_id,staff:'1'}}}/></Surface>)}
      {reports.data?.length===0&&<Text style={{color:c.ink2}}>No conversation reports for this shelter.</Text>}
    </View>}
    {staff && <View style={{ flexDirection:'row',alignItems:'center',gap:8 }}>
      <Text style={{ flex:1,fontSize:14,fontWeight:'600' }}>{shelterName ? `Inbox for ${shelterName}` : 'Choose an active shelter in Settings'}</Text>
      <TextAction label="Switch" href="/settings" />
    </View>}
    {scope.demo && <Text style={{ color:c.ink2,fontSize:12 }}>Project demo · conversations are saved on this device</Text>}
    {query.isPending ? <Shimmer style={{height:110,borderRadius:24}} /> : query.error ?
      <NativeEmpty title="Couldn’t load messages" body={errorMessage(query.error)}><TextAction label="Try again" onPress={()=>void query.refetch()} /></NativeEmpty> :
      !threads.length ? <NativeEmpty icon="message-circle" title={staff?'No customer inquiries yet':'Start with a pet or shelter'}
        body={staff?'Customer messages for this shelter will appear here.':'Open a pet and choose “Ask about”, or message a shelter from its page.'}>
        {!staff && <PillButton label="Explore shelters" href="/shelters" />}
      </NativeEmpty> : threads.map(thread=><Surface key={thread.id} style={{gap:10}}>
        <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
          {thread.shelter_photo && <Image source={{uri:thread.shelter_photo}} accessibilityLabel={thread.shelter_name} style={{width:48,height:48,borderRadius:16}} />}
          <View style={{flex:1,gap:4}}><Text style={{fontSize:17,fontWeight:'700'}}>{staff?thread.customer_name:thread.shelter_name}</Text>
            <Text style={{color:c.ink2,fontSize:12}}>{staff?thread.shelter_name:new Date(thread.updated_at).toLocaleDateString()}</Text></View>
          {thread.unread_count>0 && <Text accessibilityLabel={`${thread.unread_count} unread`} style={{color:c.accentText,fontWeight:'700'}}>{thread.unread_count}</Text>}
        </View>
        <Text numberOfLines={2} style={{color:c.ink2}}>{thread.last_message?.body||'Photo attachment'}</Text>
        {thread.assigned_staff_name && <Text style={{color:c.ink2,fontSize:12}}>Handled by {thread.assigned_staff_name}</Text>}
        <PillButton compact tone="ghost" label="Open conversation"
          href={{pathname:'/messages/[id]',params:{id:thread.id,...(staff?{staff:'1'}:{})}}} />
      </Surface>)}
    {query.hasNextPage && <PillButton tone="secondary" label="Older conversations" loading={query.isFetchingNextPage} onPress={()=>void query.fetchNextPage()} />}
  </NativePage>;
}
