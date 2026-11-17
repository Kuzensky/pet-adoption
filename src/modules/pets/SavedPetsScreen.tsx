import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { NativePage,NativeTitle,NativeEmpty,Surface,TextAction,PetPhoto } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { useSavedPets,resolveSavedPhoto,type SavedPet } from './useSavedPets';
import { errorMessage } from './api';
import { useTheme } from '../../lib/appearance';

function SavedRow({row,onRemove,busy}:{row:SavedPet;onRemove:()=>void;busy:boolean}){
  const {c}=useTheme();
  const photo=useQuery({queryKey:['saved-photo',row.listing_id,row.pet.media[0]?.path],queryFn:()=>resolveSavedPhoto(row.pet)});
  return <Surface style={{gap:12}}>
    <View style={{flexDirection:'row',gap:14,alignItems:'center'}}>
      <PetPhoto pet={photo.data??row.pet} style={{width:88,height:88,borderRadius:18}} />
      <View style={{flex:1,gap:5}}><Text style={{fontSize:18,fontWeight:'700'}}>{row.pet.name}</Text>
        <Text style={{color:c.ink2}}>{row.pet.shelter_name}</Text>
        <Text style={{color:c.ink2}}>{row.is_listed?row.is_available?'Available':'On hold':'No longer publicly listed'}</Text></View>
    </View>
    {row.is_listed&&<TextAction label="View pet" href={{pathname:'/pets/[id]',params:{id:row.listing_id}}}/>}
    <TextAction label={busy?'Updating…':'Remove from saved pets'} onPress={()=>{if(!busy)onRemove();}}/>
  </Surface>;
}
export default function SavedPetsScreen(){
  const saved=useSavedPets();const {c}=useTheme();
  return <NativePage header><NativeTitle title="Saved pets"/>
    {saved.error&&<NativeEmpty title="Couldn’t load saved pets" body={errorMessage(saved.error)}><TextAction label="Try again" onPress={()=>void saved.refetch()}/></NativeEmpty>}
    {saved.isLoading&&<Text>Loading your saved pets…</Text>}
    {saved.toggle.error&&<Text accessibilityRole="alert" style={{color:c.danger}}>{errorMessage(saved.toggle.error)}</Text>}
    {saved.data?.length===0&&<NativeEmpty title="Keep a few favourites close" body="Save a pet from its profile and return here when you’re ready."><TextAction label="Find pets" href="/pets"/></NativeEmpty>}
    {saved.data?.map(row=><SavedRow key={row.listing_id} row={row} busy={saved.toggle.isPending} onRemove={()=>saved.toggle.mutate({pet:row.pet,saved:false})}/>)}
  </NativePage>;
}
