import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, AppState, FlatList, Image, KeyboardAvoidingView, Modal, Platform, TextInput, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth/provider';
import { api, errorMessage } from '../pets/api';
import { NativeEmpty, PillButton, Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text, fonts } from '../../components/NativeTypography';
import { useTheme } from '../../lib/appearance';
import { useToast } from '../../components/ToastProvider';
import { PressScale } from '../../components/motion';
import Feather from '@expo/vector-icons/Feather';
import { chatApi } from './api';
import { useAccessRefresh, useChatRealtime, useChatScope } from './useChat';
import type { ChatAttachment, SendMessage, ShelterMessage } from './types';

export default function ConversationScreen() {
  const p=useLocalSearchParams<{id?:string;shelter?:string;customer?:string;listing?:string;application?:string;appointment?:string;rescue?:string;staff?:string}>();
  const router=useRouter(); const {user}=useAuth(); const {c}=useTheme(); const insets=useSafeAreaInsets();
  const staff=p.staff==='1'; const {scope,key}=useChatScope(staff); const client=useQueryClient(); const {showToast}=useToast();
  const [draft,setDraft]=useState(''); const [pending,setPending]=useState(false); const [error,setError]=useState('');
  const [retry,setRetry]=useState<{payload:SendMessage;key:string}|null>(null);
  const [selectedPhoto,setSelectedPhoto]=useState<string|null>(null);
  const [photoAlt,setPhotoAlt]=useState('');
  const [preview,setPreview]=useState<ChatAttachment|null>(null);
  const [action,setAction]=useState<'report'|'restrict'|null>(null); const [reason,setReason]=useState('');
  const detail=useQuery({queryKey:[...key,'thread',p.id??'new',p.shelter,p.customer], enabled:!!user && (!!p.id || !!p.shelter),
    queryFn:()=>p.id ? chatApi.thread(scope,p.id) : chatApi.find(scope,p.shelter!,staff?p.customer:undefined) });
  const thread=detail.data; const id=thread?.id; const shelterId=thread?.organization_id??p.shelter;
  const shelter=useQuery({queryKey:['shelters',scope.demo?'demo':'live',shelterId], enabled:!!shelterId && !thread,
    queryFn:()=>api.shelters(shelterId)});
  const name=thread?.shelter_name??shelter.data?.[0]?.name??'Shelter';
  const photo=thread?.shelter_photo??shelter.data?.[0]?.photo_url;
  const contextId=p.appointment??p.listing??p.application??p.rescue;
  const contextType=p.appointment?'appointment':p.listing?'listing':p.application?'application':p.rescue?'rescue':undefined;
  const contextPet=useQuery({queryKey:['pets',scope.demo?'demo':'live',p.listing],enabled:!!p.listing,
    queryFn:()=>api.pets({},p.listing)});
  const messages=useInfiniteQuery({queryKey:[...key,'messages',id], enabled:!!id,initialPageParam:undefined as number|undefined,
    queryFn:({pageParam})=>chatApi.messages(scope,id!,pageParam),
    getNextPageParam:last=>last.length===50?last[0]?.seq:undefined});
  const rows=[...new Map((messages.data?.pages.flatMap(page=>[...page].reverse())??[]).map(m=>[m.id,m])).values()];
  const newest=messages.data?.pages[0]?.at(-1)?.seq;
  useChatRealtime(scope,id);
  useAccessRefresh(detail.error??messages.error, staff);
  const marked=useRef<{id:string;seq:number}|null>(null);
  useFocusEffect(useCallback(()=>{
    let alive=true;
    const mark=()=>{
      if(!id || !newest || (marked.current?.id===id && marked.current.seq>=newest) || AppState.currentState!=='active') return;
      void chatApi.read(scope,id,newest).then(()=>{
        if(!alive)return; marked.current={id,seq:newest}; void client.invalidateQueries({queryKey:['chat']});
      }).catch(()=>{});
    };
    mark(); const sub=AppState.addEventListener('change',value=>{if(value==='active')mark();});
    return()=>{alive=false;sub.remove();};
  },[id,newest,scope.userId,scope.demo,scope.staff,client]));
  useEffect(()=>{
    if(!p.id && thread) router.replace({pathname:'/messages/[id]',params:{id:thread.id,...(p.listing?{listing:p.listing}:{}),
      ...(p.application?{application:p.application}:{}),...(p.appointment?{appointment:p.appointment}:{}),...(p.rescue?{rescue:p.rescue}:{})}});
  },[thread?.id,p.id]);
  useEffect(()=>{
    if(thread&&!scope.demo&&thread.customer_id!==user?.id&&p.staff!=='1')
      router.setParams({staff:'1'});
  },[thread?.id,thread?.customer_id,user?.id,scope.demo,p.staff,router]);
  const canStaff=scope.demo?staff:!!user?.memberships.some(m=>m.organization_id===shelterId && ['staff','admin'].includes(m.role));
  const canAdmin=scope.demo?staff&&user?.roles.includes('admin'):!!user?.memberships.some(m=>m.organization_id===shelterId && m.role==='admin');
  const paused=!!thread?.restricted && !staff;
  async function choosePhoto() {
    try {
      const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
      if(!permission.granted)throw new Error('Allow photo access to attach an image.');
      const selection=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.7,exif:false});
      if(selection.canceled)return;
      const asset=selection.assets[0];
      if((asset.fileSize??0)>5*1024*1024 || asset.width*asset.height>12_000_000)throw new Error('Use a photo smaller than 5 MB and 12 megapixels.');
      setSelectedPhoto(asset.uri);setPhotoAlt(`Photo shared with ${name}`);setError('');
    }catch(e){setError(errorMessage(e));}
  }
  async function send(retryValue?:{payload:SendMessage;key:string}) {
    if(pending || !shelterId)return;
    const attempt=retryValue??{key:Crypto.randomUUID(),payload:{shelter_id:shelterId,body:draft.trim(),
      ...(thread?{customer_id:thread.customer_id}:staff&&p.customer?{customer_id:p.customer}:{}),...(contextType&&contextId?{context_type:contextType,context_id:contextId}:{})}};
    if(!attempt.payload.body&&!selectedPhoto&&!attempt.payload.attachment_id)return;
    setPending(true);setError('');
    let messageAttempted=false;
    try {
      if(!retryValue&&selectedPhoto){
        const uploaded=await chatApi.upload(scope,shelterId,thread?.customer_id??(staff?p.customer:undefined)??user!.id,selectedPhoto,photoAlt.trim()||`Photo shared with ${name}`);
        attempt.payload.attachment_id=uploaded.id;
      }
      messageAttempted=true;
      const sent=await chatApi.send(scope,attempt.payload,attempt.key);
      setRetry(null); setSelectedPhoto(null);setPhotoAlt('');setDraft(current=>current.trim()===attempt.payload.body?'':current);
      await client.invalidateQueries({queryKey:['chat']});
      if(!p.id)router.replace({pathname:'/messages/[id]',params:{id:sent.conversation_id}});
    } catch(e){if(messageAttempted)setRetry(attempt);setError(errorMessage(e));}
    finally{setPending(false);}
  }
  async function moderate() {
    if(!id || reason.trim().length<5){setError('Please enter a reason of at least 5 characters.');return;}
    setPending(true);setError('');
    try {
      if(action==='report') await chatApi.report(scope,id,reason);
      else await chatApi.restrict(scope,id,!thread?.restricted,reason);
      showToast({title:action==='report'?'Conversation reported':'Messaging updated'});
      setAction(null);setReason('');await client.invalidateQueries({queryKey:['chat']});
    }catch(e){setError(errorMessage(e));}finally{setPending(false);}
  }
  const back=()=>router.canGoBack()?router.back():router.replace('/chat');
  if(detail.error || shelter.error)return <View style={{flex:1,padding:24,paddingTop:insets.top+20,backgroundColor:c.bg}}>
    <Stack.Screen options={{headerShown:false}} />
    <NativeEmpty title="Couldn’t open this conversation" body={errorMessage(detail.error??shelter.error)}>
      <TextAction label="Try again" onPress={()=>{void detail.refetch();void shelter.refetch();}} /><TextAction label="Messages" href="/chat" />
    </NativeEmpty></View>;
  // Report, assignment and pause live in one menu instead of a row of links.
  const openMenu=()=>{
    if(!thread)return;
    const items:{label:string;run:()=>void;destructive?:boolean}[]=[];
    if(staff&&canStaff)items.push({label:thread.assigned_staff_id?'Release conversation':'Take conversation',run:()=>{
      void chatApi.assign(scope,id!,thread.assigned_staff_id?null:user!.id).then(()=>client.invalidateQueries({queryKey:['chat']})).catch(e=>setError(errorMessage(e)));}});
    if(staff&&canAdmin)items.push({label:thread.restricted?'Reopen messaging':'Pause messaging',run:()=>{setAction('restrict');setReason('');}});
    items.push({label:'Report',destructive:true,run:()=>{setAction('report');setReason('');}});
    if(Platform.OS==='ios')ActionSheetIOS.showActionSheetWithOptions({options:[...items.map(i=>i.label),'Cancel'],cancelButtonIndex:items.length,
      destructiveButtonIndex:items.findIndex(i=>i.destructive)},index=>items[index]?.run());
    else Alert.alert('Conversation',undefined,[...items.map(i=>({text:i.label,style:i.destructive?'destructive' as const:'default' as const,onPress:i.run})),{text:'Cancel',style:'cancel'}]);
  };
  return <KeyboardAvoidingView style={{flex:1,backgroundColor:c.bg}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <Stack.Screen options={{headerShown:false}} />
    <View style={{paddingTop:insets.top+10,paddingHorizontal:20,gap:12,paddingBottom:12}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
        <PressScale accessibilityRole="button" accessibilityLabel="Back to messages" onPress={back} style={{width:44,height:44,justifyContent:'center'}}><Text style={{fontSize:26}}>‹</Text></PressScale>
        {!!photo&&<Image source={{uri:photo}} style={{width:44,height:44,borderRadius:14}} accessibilityLabel={name} />}
        <View style={{flex:1,gap:4}}><Text style={{fontSize:17,fontWeight:'700'}}>{name}</Text>
          <Text style={{fontSize:12,color:c.ink2}}>{staff?thread?.customer_name??'Customer conversation':'Shelter team'}</Text></View>
        {thread&&<PressScale accessibilityRole="button" accessibilityLabel="Conversation options" haptic="tap" onPress={openMenu}
          style={{width:40,height:40,borderRadius:20,backgroundColor:c.surface,boxShadow:c.raised,alignItems:'center',justifyContent:'center'}}>
          <Feather name="more-horizontal" size={20} color={c.ink} />
        </PressScale>}
      </View>
      {!!contextId&&<Surface style={{padding:12,gap:4}}><Text style={{fontWeight:'600'}}>About {contextPet.data?.[0]?.name??(contextType==='appointment'?'your appointment':contextType==='application'?'your application':contextType==='rescue'?'your rescue report':'this pet')}</Text>
        {p.listing&&<TextAction label="View pet" href={{pathname:'/pets/[id]',params:{id:p.listing}}} />}</Surface>}
      {paused&&<Text style={{color:c.ink2}}>Messaging is paused. Your application history and shelter updates remain available.</Text>}
      {action&&<Surface style={{gap:10}}><Text style={{fontWeight:'700'}}>{action==='report'?'Report this conversation':'Reason for changing messaging access'}</Text>
        <TextInput accessibilityLabel="Reason" value={reason} onChangeText={setReason} maxLength={2000} multiline style={{color:c.ink,minHeight:60,fontSize:15}} />
        <PillButton compact label="Submit" loading={pending} onPress={()=>void moderate()} /><TextAction label="Cancel" onPress={()=>setAction(null)} /></Surface>}
    </View>
    {detail.isPending || (!!id&&messages.isPending)?<ActivityIndicator color={c.accentText} style={{flex:1}}/>:
      <FlatList inverted data={rows} keyExtractor={m=>m.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
        contentContainerStyle={{paddingHorizontal:20,paddingVertical:14,gap:10,flexGrow:1}}
        onEndReached={()=>{if(messages.hasNextPage&&!messages.isFetchingNextPage)void messages.fetchNextPage();}}
        ListFooterComponent={messages.isFetchingNextPage?<ActivityIndicator color={c.accentText}/>:undefined}
        ListEmptyComponent={<View style={{transform:[{scaleY:-1}],paddingVertical:28}}><Text style={{color:c.ink2,textAlign:'center'}}>Send a message to start your conversation with {name}.</Text></View>}
        renderItem={({item})=><MessageBubble message={item} mine={scope.demo?item.sender_side===(staff?'shelter':'customer'):item.sender_id===user?.id}
          readSeq={thread?.other_read_seq??0} onPhoto={setPreview} onReload={()=>void messages.refetch()}/>} />}
    {!!messages.error&&<Text accessibilityRole="alert" style={{color:c.danger,paddingHorizontal:20}}>{errorMessage(messages.error)}</Text>}
    {!!error&&<View style={{padding:16,gap:8}}><Text accessibilityRole="alert" style={{color:c.danger}}>{error}</Text>
      {retry&&<TextAction label="Retry the same message" onPress={()=>void send(retry)}/>}
    </View>}
    {selectedPhoto&&<View style={{paddingHorizontal:20,paddingVertical:10,flexDirection:'row',gap:12,alignItems:'center'}}>
      <Image source={{uri:selectedPhoto}} style={{width:64,height:64,borderRadius:12}} accessibilityLabel="Selected photo" />
      <TextInput accessibilityLabel="Photo description" value={photoAlt} onChangeText={setPhotoAlt} maxLength={160} editable={!pending&&!retry}
        style={{flex:1,color:c.ink,minHeight:44}} />
      {!pending&&!retry&&<TextAction label="Remove" onPress={()=>setSelectedPhoto(null)}/>}
    </View>}
    <View style={{paddingHorizontal:20,paddingTop:12,paddingBottom:Math.max(insets.bottom,12),borderTopWidth:1,borderColor:c.line,flexDirection:'row',gap:10,alignItems:'center'}}>
      <PillButton compact tone="ghost" label="Photo" disabled={pending||paused||detail.isPending||!!retry} onPress={()=>void choosePhoto()} />
      <TextInput accessibilityLabel="Message" placeholder={`Message ${name}`} placeholderTextColor={c.ink2} value={draft}
        onChangeText={setDraft} maxLength={4000} multiline editable={!pending&&!paused&&!detail.isPending&&!retry}
        style={{flex:1,minHeight:48,maxHeight:120,color:c.ink,fontSize:15,fontFamily:fonts.regular,paddingVertical:10}} />
      <PillButton compact label="Send" disabled={(!draft.trim()&&!selectedPhoto)||pending||paused||detail.isPending||!!retry} loading={pending} onPress={()=>void send()} />
    </View>
    {retry&&<TextAction label="Discard failed attempt and edit" onPress={()=>{setRetry(null);setError('');}} />}
    <Modal visible={!!preview} onRequestClose={()=>setPreview(null)} animationType="fade">
      <View style={{flex:1,backgroundColor:c.bg,paddingTop:insets.top+12,paddingBottom:insets.bottom+12,paddingHorizontal:20,gap:12}}>
        <PillButton label="Close photo" tone="secondary" onPress={()=>setPreview(null)}/>
        {preview?.url&&<Image source={{uri:preview.url}} accessibilityLabel={preview.alt_text} resizeMode="contain" style={{flex:1,width:'100%'}}/>}
        <Text>{preview?.alt_text}</Text>
      </View>
    </Modal>
  </KeyboardAvoidingView>;
}

function MessageBubble({message,mine,readSeq,onPhoto,onReload}:{message:ShelterMessage;mine:boolean;readSeq:number;onPhoto:(photo:ChatAttachment)=>void;onReload:()=>void}) {
  const {c}=useTheme();
  const applicationId=message.context_type==='application'?message.context_id:message.context_application_id;
  if(message.sender_side==='system')return <Surface style={{alignSelf:'center',padding:14,maxWidth:'94%',gap:8}}>
    <Text style={{fontWeight:'700',fontSize:13}}>{message.context_name??'Adoption update'}</Text>
    <Text style={{color:c.ink2,fontSize:13,lineHeight:20}}>{message.body}</Text>
    {!!applicationId&&<TextAction label="Open adoption journey" href={{pathname:'/applications/[id]',params:{id:applicationId}}}/>}
  </Surface>;
  return <View style={{alignSelf:mine?'flex-end':'flex-start',maxWidth:'88%',paddingHorizontal:16,paddingVertical:12,gap:5,
    backgroundColor:mine?c.accent:c.surface2,borderRadius:22}}>
    <Text style={{fontSize:11,fontWeight:'600',color:mine?c.accentInk:c.ink2}}>{message.sender_name}{message.sender_side==='shelter'?' · Shelter staff':''}</Text>
    {!!message.context_name&&<Text style={{fontSize:12,color:mine?c.accentInk:c.ink2}}>About {message.context_name}</Text>}
    {!!message.attachment&&<PressScale accessibilityRole="button" accessibilityLabel={message.attachment.url?`Open photo: ${message.attachment.alt_text}`:'Reload photo'}
      onPress={()=>message.attachment?.url?onPhoto(message.attachment):onReload()}>
      {message.attachment.url?<Image source={{uri:message.attachment.url}} accessibilityLabel={message.attachment.alt_text} style={{width:210,height:180,borderRadius:14}}/>
        :<Text style={{color:mine?c.accentInk:c.ink}}>Photo unavailable · Tap to reload</Text>}
    </PressScale>}
    {!!message.body&&<Text style={{fontSize:15,lineHeight:22,color:mine?c.accentInk:c.ink}}>{message.body}</Text>}
    <Text style={{fontSize:10,color:mine?c.accentInk:c.ink2}}>{new Date(message.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}{mine?readSeq>=message.seq?' · Read':' · Sent':''}</Text>
  </View>;
}
