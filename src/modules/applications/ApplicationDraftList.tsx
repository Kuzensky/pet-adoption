import { useState } from 'react';
import { View } from 'react-native';
import { useApplicationDrafts } from './useApplicationDrafts';
import { Surface,TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { useTheme } from '../../lib/appearance';
import { errorMessage } from '../pets/api';

export function ApplicationDraftList(){
  const drafts=useApplicationDrafts();const {c}=useTheme();const [error,setError]=useState('');
  const [removing,setRemoving]=useState<string|null>(null);
  if(drafts.error)return <Surface><Text>Couldn’t load application drafts.</Text><TextAction label="Try again" onPress={()=>void drafts.refetch()}/></Surface>;
  if(!drafts.data?.length)return null;
  return <View style={{gap:12}}><Text accessibilityRole="header" style={{fontSize:18,fontWeight:'700'}}>Continue an application</Text>
    {!!error&&<Text accessibilityRole="alert" style={{color:c.danger}}>{error}</Text>}
    {drafts.data.map(draft=><Surface key={draft.listing_id} style={{gap:10}}>
      <Text style={{fontSize:17,fontWeight:'700'}}>{draft.pet_name}</Text>
      <Text style={{color:c.ink2}}>{draft.shelter_name??'Adoption application'} · Draft</Text>
      {draft.is_available!==false?<TextAction label="Continue application" href={{pathname:'/pets/[id]/apply',params:{id:draft.listing_id}}}/>
        :<Text style={{color:c.ink2}}>This pet is no longer accepting applications. You can discard this draft.</Text>}
      <TextAction label={removing===draft.listing_id?'Removing…':'Discard draft'} onPress={()=>{
        if(removing)return;setRemoving(draft.listing_id);setError('');
        void drafts.removeDraft(draft.listing_id).catch(e=>setError(errorMessage(e))).finally(()=>setRemoving(null));
      }}/>
    </Surface>)}
  </View>;
}
