import { useCallback, useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, AppState, StyleSheet, FlatList, Image, KeyboardAvoidingView, Modal, Platform, TextInput, View } from 'react-native';
import { Link, Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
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
import * as DocumentPicker from 'expo-document-picker';
import { BlurView } from 'expo-blur';
import { withAlpha } from '../../lib/theme';
import Feather from '@expo/vector-icons/Feather';
import { chatApi } from './api';
import { useAccessRefresh, useChatRealtime, useChatScope } from './useChat';
import type { ChatAttachment, SendMessage, ShelterMessage } from './types';

export default function ConversationScreen() {
  const p=useLocalSearchParams<{id?:string;shelter?:string;customer?:string;listing?:string;application?:string;appointment?:string;rescue?:string;staff?:string}>();
  const router=useRouter(); const {user}=useAuth(); const {c,dark}=useTheme(); const insets=useSafeAreaInsets();
  const staff=p.staff==='1'; const {scope,key}=useChatScope(staff); const client=useQueryClient(); const {showToast}=useToast();
  const [draft,setDraft]=useState(''); const [pending,setPending]=useState(false); const [error,setError]=useState('');
  const [retry,setRetry]=useState<{payload:SendMessage;key:string}|null>(null);
  const [selectedPhoto,setSelectedPhoto]=useState<string|null>(null);
  const [headerHeight,setHeaderHeight]=useState(110);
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
  async function choosePhoto(source:'library'|'camera'|'files') {
    try {
      let uri:string, size=0, pixels=0;
      if(source==='files'){
        // Attachments are stored as images, so the file browser offers images only.
        const picked=await DocumentPicker.getDocumentAsync({type:'image/*',copyToCacheDirectory:true});
        if(picked.canceled)return;
        uri=picked.assets[0].uri; size=picked.assets[0].size??0;
      }else{
        const permission=source==='camera'?await ImagePicker.requestCameraPermissionsAsync():await ImagePicker.requestMediaLibraryPermissionsAsync();
        if(!permission.granted)throw new Error(source==='camera'?'Allow camera access to take a photo.':'Allow photo access to attach an image.');
        const options={mediaTypes:['images'] as ImagePicker.MediaType[],quality:0.7,exif:false};
        const selection=source==='camera'?await ImagePicker.launchCameraAsync(options):await ImagePicker.launchImageLibraryAsync(options);
        if(selection.canceled)return;
        const asset=selection.assets[0]; uri=asset.uri; size=asset.fileSize??0; pixels=asset.width*asset.height;
      }
      if(size>5*1024*1024 || pixels>12_000_000)throw new Error('Use a photo smaller than 5 MB and 12 megapixels.');
      setSelectedPhoto(uri);setPhotoAlt(`Photo shared with ${name}`);setError('');
    }catch(e){setError(errorMessage(e));}
  }
  const attach=()=>{
    const items:[string,'library'|'camera'|'files'][]=[['Photo library','library'],['Take photo','camera'],['Files','files']];
    if(Platform.OS==='ios')ActionSheetIOS.showActionSheetWithOptions({options:[...items.map(i=>i[0]),'Cancel'],cancelButtonIndex:items.length},
      index=>{const item=items[index];if(item)void choosePhoto(item[1]);});
    else Alert.alert('Add',undefined,[...items.map(([text,source])=>({text,onPress:()=>void choosePhoto(source)})),{text:'Cancel',style:'cancel' as const}]);
  };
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
    {/* Frosted header floating over the messages, like an iOS navigation bar. */}
    <View onLayout={e=>setHeaderHeight(e.nativeEvent.layout.height)}
      style={{position:'absolute',top:0,left:0,right:0,zIndex:5,paddingTop:insets.top+6,paddingHorizontal:16,gap:12,paddingBottom:10,
        overflow:'hidden',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:c.line}}>
      {Platform.OS==='ios'?<BlurView tint={dark?'systemChromeMaterialDark':'systemChromeMaterialLight'} intensity={100} style={StyleSheet.absoluteFill}/>
        :<View style={[StyleSheet.absoluteFill,{backgroundColor:withAlpha(c.bg,0.96)}]}/>}
      <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
        <PressScale accessibilityRole="button" accessibilityLabel="Back to messages" onPress={back} style={{width:44,height:44,justifyContent:'center'}}><Text style={{fontSize:26}}>‹</Text></PressScale>
        {!!photo&&<Image source={{uri:photo}} style={{width:44,height:44,borderRadius:14}} accessibilityLabel={name} />}
        <View style={{flex:1,gap:2}}><Text numberOfLines={1} style={{fontSize:17,fontWeight:'700'}}>{name}</Text>
          <Text numberOfLines={1} style={{fontSize:12,color:c.ink2}}>{staff?thread?.customer_name??'Customer conversation':'Shelter team'}</Text></View>
        {thread&&<PressScale accessibilityRole="button" accessibilityLabel="Conversation options" haptic="tap" onPress={openMenu}
          style={{width:40,height:40,borderRadius:20,backgroundColor:c.surface,boxShadow:c.raised,alignItems:'center',justifyContent:'center'}}>
          <Feather name="more-horizontal" size={20} color={c.ink} />
        </PressScale>}
      </View>
      {/* What this chat is about, as a slim chip under the name rather than a card. */}
      {!!contextId&&(()=>{const pet=contextPet.data?.[0];
        const text=pet?.name??(contextType==='appointment'?'Your appointment':contextType==='application'?'Your application':contextType==='rescue'?'Your rescue report':'This pet');
        const chip=<View style={{flexDirection:'row',alignItems:'center',gap:8,alignSelf:'flex-start',paddingLeft:4,paddingRight:12,paddingVertical:4,
          borderRadius:999,backgroundColor:withAlpha(c.surface,0.8)}}>
          {pet?.media[0]?.url?<Image source={{uri:pet.media[0].url}} style={{width:24,height:24,borderRadius:12}} accessibilityIgnoresInvertColors/>
            :<View style={{width:24,height:24,borderRadius:12,backgroundColor:c.surface2,alignItems:'center',justifyContent:'center'}}><Feather name="paperclip" size={12} color={c.ink2}/></View>}
          <Text style={{fontSize:13,fontWeight:'600'}}>About {text}</Text>
          {!!p.listing&&<Feather name="chevron-right" size={14} color={c.ink3}/>}
        </View>;
        return p.listing?<Link href={{pathname:'/pets/[id]',params:{id:p.listing}}} asChild><PressScale accessibilityRole="link" accessibilityLabel={`About ${text}, view pet`} style={{alignSelf:'flex-start'}}>{chip}</PressScale></Link>:chip;})()}
      {paused&&<Text style={{color:c.ink2}}>Messaging is paused. Your application history and shelter updates remain available.</Text>}
      {action&&<Surface style={{gap:10}}><Text style={{fontWeight:'700'}}>{action==='report'?'Report this conversation':'Reason for changing messaging access'}</Text>
        <TextInput accessibilityLabel="Reason" value={reason} onChangeText={setReason} maxLength={2000} multiline style={{color:c.ink,minHeight:60,fontSize:15}} />
        <PillButton compact label="Submit" loading={pending} onPress={()=>void moderate()} /><TextAction label="Cancel" onPress={()=>setAction(null)} /></Surface>}
    </View>
    {detail.isPending || (!!id&&messages.isPending)?<ActivityIndicator color={c.accentText} style={{flex:1,marginTop:headerHeight}}/>:
      <FlatList inverted data={rows} keyExtractor={m=>m.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
        // Inverted, so paddingBottom sits at the top: room for the floating header.
        contentContainerStyle={{paddingHorizontal:20,paddingTop:14,paddingBottom:headerHeight+14,gap:10,flexGrow:1}}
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
    <View style={{paddingHorizontal:20,paddingTop:10,paddingBottom:Math.max(insets.bottom,10),flexDirection:'row',gap:10,alignItems:'flex-end'}}>
      <PressScale accessibilityRole="button" accessibilityLabel="Add a photo or file" haptic="tap" disabled={pending||paused||detail.isPending||!!retry}
        onPress={attach} style={{width:40,height:40,borderRadius:20,backgroundColor:c.surface2,alignItems:'center',justifyContent:'center'}}>
        <Feather name="plus" size={22} color={c.ink} />
      </PressScale>
      <View style={{flex:1,flexDirection:'row',alignItems:'flex-end',minHeight:44,borderRadius:22,backgroundColor:c.surface2,paddingLeft:16,paddingRight:4,paddingVertical:4}}>
        <TextInput accessibilityLabel="Message" placeholder="Message" placeholderTextColor={c.ink3} value={draft}
          onChangeText={setDraft} maxLength={4000} multiline editable={!pending&&!paused&&!detail.isPending&&!retry}
          style={{flex:1,maxHeight:120,color:c.ink,fontSize:15,fontFamily:fonts.regular,paddingTop:8,paddingBottom:8}} />
        {(()=>{const ready=(!!draft.trim()||!!selectedPhoto)&&!pending&&!paused&&!detail.isPending&&!retry;
          return <PressScale accessibilityRole="button" accessibilityLabel="Send" accessibilityState={{disabled:!ready,busy:pending}} disabled={!ready} haptic="soft"
            onPress={()=>void send()} style={{width:36,height:36,borderRadius:18,backgroundColor:ready?c.accent:c.line,alignItems:'center',justifyContent:'center'}}>
            {pending?<ActivityIndicator size="small" color={c.accentInk}/>:<Feather name="arrow-up" size={19} color={ready?c.accentInk:c.ink3} />}
          </PressScale>;})()}
      </View>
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
  if(message.sender_side==='system')return <UpdateCard message={message} applicationId={applicationId} />;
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

/**
 * An adoption update drawn from what it says: a check-in shows how far along
 * the 30 days it is, a meeting shows a calendar, a decision shows its outcome.
 */
function readUpdate(body:string){
  const text=body.toLowerCase(), day=Number(/day (\d+)/.exec(text)?.[1]);
  if(day)return {kind:'checkin' as const,icon:'heart' as const,title:`Day ${day} check-in`,day,
    status:text.includes('reviewed')?'Reviewed':text.includes('help')?'Help asked':'Shared'};
  if(/meeting|appointment|interview|handover|visit/.test(text))return {kind:'meeting' as const,icon:'calendar' as const,title:'Meeting update',
    status:text.includes('confirm')?'Confirmed':text.includes('cancel')?'Cancelled':text.includes('propos')?'Proposed':'Updated'};
  if(/approved|completed|adopted/.test(text))return {kind:'good' as const,icon:'check' as const,title:'Good news',status:'Approved'};
  if(/declin|reject|withdr|released/.test(text))return {kind:'ended' as const,icon:'x' as const,title:'Application closed',status:'Closed'};
  return {kind:'info' as const,icon:'bell' as const,title:'Adoption update',status:''};
}
function UpdateCard({message,applicationId}:{message:ShelterMessage;applicationId?:string|null}){
  const {c}=useTheme();
  const u=readUpdate(message.body);
  const accent=u.kind==='ended'?c.danger:c.accent;
  return <View style={{alignSelf:'center',width:'94%',borderRadius:22,backgroundColor:c.surface,boxShadow:c.raised,padding:14,gap:12}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
      <View style={{width:40,height:40,borderRadius:20,backgroundColor:withAlpha(accent,0.1),alignItems:'center',justifyContent:'center'}}>
        <Feather name={u.icon} size={18} color={accent} />
      </View>
      <View style={{flex:1,minWidth:0}}>
        <Text numberOfLines={1} style={{fontSize:15,fontWeight:'600'}}>{message.context_name&&u.kind==='info'?message.context_name:u.title}</Text>
        <Text style={{fontSize:12,color:c.ink3}}>{new Date(message.created_at).toLocaleDateString([],{month:'short',day:'numeric'})}</Text>
      </View>
      {!!u.status&&<View style={{borderRadius:999,paddingHorizontal:10,paddingVertical:4,backgroundColor:withAlpha(accent,0.1)}}>
        <Text style={{fontSize:12,fontWeight:'600',color:accent}}>{u.status}</Text>
      </View>}
    </View>
    {u.kind==='checkin'?<View style={{gap:6}}>
      {/* Settling-in timeline: the 7- and 30-day check-ins on one track. */}
      <View style={{height:6,borderRadius:3,backgroundColor:c.surface2,overflow:'hidden'}}>
        <View style={{width:`${Math.min(u.day/30,1)*100}%`,height:6,borderRadius:3,backgroundColor:c.accent}} />
      </View>
      <View style={{flexDirection:'row',justifyContent:'space-between'}}>
        <Text style={{fontSize:11,color:c.ink3}}>Home</Text>
        <Text style={{fontSize:11,color:u.day>=7?c.ink:c.ink3,fontWeight:u.day===7?'600':'400'}}>Day 7</Text>
        <Text style={{fontSize:11,color:u.day>=30?c.ink:c.ink3,fontWeight:u.day===30?'600':'400'}}>Day 30</Text>
      </View>
    </View>:<Text style={{color:c.ink2,fontSize:14,lineHeight:20}}>{message.body}</Text>}
    {!!applicationId&&<Link href={{pathname:'/applications/[id]',params:{id:applicationId}}} asChild>
      <PressScale accessibilityRole="link" haptic="soft" style={{minHeight:40,borderRadius:999,backgroundColor:c.surface2,
        flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6}}>
        <Text style={{fontSize:14,fontWeight:'600'}}>View journey</Text>
        <Feather name="chevron-right" size={16} color={c.ink} />
      </PressScale>
    </Link>}
  </View>;
}
