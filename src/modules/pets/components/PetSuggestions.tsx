import { ScrollView, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { usePersonalProfile } from '../../onboarding/usePersonalProfile';
import { api, errorMessage } from '../api';
import { suggestionReason } from '../recommendations';
import { NativeEmpty, NativePetCard, NativeSectionTitle, TextAction } from '../../../components/NativeUI';
import { NativeText as Text } from '../../../components/NativeTypography';
import { useTheme } from '../../../lib/appearance';
export function PetSuggestions() {
  const profile=usePersonalProfile();const {c}=useTheme();const preferences=profile.data;
  const suggestions=useQuery({queryKey:['pet-suggestions',profile.workspaceKey,preferences?.species,preferences?.pet_ages,preferences?.pet_sizes],
    enabled:!!preferences?.completed_at,queryFn:()=>api.suggestions(preferences!)});
  if(!preferences?.completed_at)return null;
  const hasPreferences=!!(preferences.species.length||preferences.pet_ages.length||preferences.pet_sizes.length);
  const hasMatches=!!suggestions.data?.some(row=>row.matches.length>0);
  return <View style={{gap:12}}>
    <NativeSectionTitle title={hasPreferences&&hasMatches?'Based on your preferences':'More pets to meet'} href="/pets" action="All pets" />
    {suggestions.isPending?<Text>Finding pets to explore…</Text>:suggestions.error?<NativeEmpty title="Suggestions unavailable" body={errorMessage(suggestions.error)}>
      <TextAction label="Try again" onPress={()=>void suggestions.refetch()} /><TextAction label="Browse all pets" href="/pets" />
    </NativeEmpty>:!suggestions.data?.length?<Text>No available pets to suggest right now. You can still browse every shelter.</Text>:
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginHorizontal:-20}} contentContainerStyle={{paddingHorizontal:20,gap:12,paddingBottom:8}}>
        {suggestions.data.map(row=><View key={row.pet.id} style={{width:190,gap:10}}><NativePetCard pet={row.pet} width={190} />
          <Text style={{fontSize:13,lineHeight:19,color:c.ink2,paddingHorizontal:8}}>{suggestionReason(row)}</Text></View>)}
      </ScrollView>}
    {hasPreferences&&suggestions.isSuccess&&!hasMatches&&!!suggestions.data.length&&<Text style={{color:c.ink2,lineHeight:21}}>No available pets match your preferences right now. You can explore these pets or edit your preferences.</Text>}
    <Text style={{color:c.ink2,fontSize:12,lineHeight:18}}>Pet preferences guide suggestions. The shelter reviews each adoption application.</Text>
    <TextAction label="Edit pet preferences" href={{pathname:'/profile-setup',params:{edit:'1'}}} />
  </View>;
}
