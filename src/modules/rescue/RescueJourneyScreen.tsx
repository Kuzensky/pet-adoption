import { useCallback, useState } from 'react';
import { Image, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import { useAuth } from '../auth/provider';
import { isDemo } from '../../lib/supabase';
import { rescueApi, type RescuePhoto } from './api';
import { api, errorMessage } from '../pets/api';
import { NativeEmpty, NativePage, NativeTitle, PillButton, StatusPill, Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { NativeField } from './fields';
import { useTheme } from '../../lib/appearance';
import { ActionDialog, type Action } from '../../components/ActionDialog';

export function RescuePhotos({ photos, refresh }: { photos: RescuePhoto[]; refresh: () => void }) {
  return <View style={{ gap: 14 }}>{photos.map(p => <Surface key={p.id}>
    {p.url ? <Image source={{ uri: p.url }} accessibilityLabel={p.alt_text} resizeMode="contain" style={{ width: '100%', height: 230, borderRadius: 16 }}
      onError={refresh} /> : <Text>Photo temporarily unavailable. Refresh to request access again.</Text>}
    <Text>{p.alt_text}</Text>
  </Surface>)}</View>;
}
export default function RescueJourneyScreen() {
  const { id } = useLocalSearchParams<{id: string}>();
  const { user, demoDataEnabled, setActiveShelterId } = useAuth();
  const { c } = useTheme(); const cache = useQueryClient(); const router = useRouter();
  const scope = { userId: user?.id ?? '', demo: isDemo || demoDataEnabled, staff: !!user?.roles.some(r => ['staff','admin'].includes(r)) };
  const detail = useQuery({ queryKey: ['rescue-journey', scope.demo?'demo':'live', user?.id, id], enabled: !!user && !!id,
    queryFn: () => rescueApi.report(scope, id) });
  useFocusEffect(useCallback(() => { void detail.refetch(); }, [id, scope.demo, user?.id]));
  const [selected, setSelected] = useState<{uri: string; key: string} | null>(null);
  const [alt, setAlt] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [action, setAction] = useState<Action | null>(null);
  const value = detail.data;
  async function choosePhoto() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) throw new Error('Allow photo library access to choose evidence.');
      const selection = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, exif: false });
      if (selection.canceled) return;
      const asset = selection.assets[0];
      if ((asset.fileSize ?? 0)>5*1024*1024 || asset.width*asset.height>12_000_000) throw new Error('Use a photo smaller than 5 MB and 12 megapixels.');
      setSelected({ uri: asset.uri, key: Crypto.randomUUID() });setError('');
    } catch(e) { setError(errorMessage(e)); }
  }
  async function upload() {
    if (busy || !selected || !alt.trim()) return;
    setBusy(true);setError('');
    try { await rescueApi.upload(scope, id, selected.uri, alt.trim(), selected.key);setSelected(null);setAlt('');await detail.refetch(); }
    catch(e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  if (detail.isPending) return <NativePage header><Text>Loading private report…</Text></NativePage>;
  if (!value || detail.error) return <NativePage header><NativeEmpty title="Report unavailable" body={errorMessage(detail.error)}>
    <TextAction label="Try again" onPress={() => void detail.refetch()} /><TextAction label="My Journey" href="/activity" />
  </NativeEmpty></NativePage>;
  const r = value.report; const open = !['resolved','closed'].includes(r.status);
  return <NativePage header contentContainerStyle={{ gap: 18 }}>
    <NativeTitle title={`Report ${r.id.slice(0,8).toUpperCase()}`} eyebrow={value.shelter.name} />
    <StatusPill label={r.status.replaceAll('_',' ')} /><Text>{r.description}</Text>
    <Surface><Text style={{ fontWeight: '700' }}>Private report details</Text><Text>Location: {r.location_details}</Text>
      <Text>Contact: {r.reporter_name} · {r.reporter_contact}</Text><Text>Urgency: {r.urgency}</Text></Surface>
    {!!r.reporter_id && <PillButton label={value.can_manage ? 'Reply to the reporter' : `Talk to ${value.shelter.name}`} tone="secondary"
      href={{pathname:'/messages/new',params:{shelter:value.shelter.id,rescue:r.id,...(value.can_manage?{staff:'1',customer:r.reporter_id}:{})}}} />}
    <RescuePhotos photos={value.photos} refresh={() => void detail.refetch()} />
    <TextAction label="Refresh report and photo access" onPress={() => void detail.refetch()} />
    {open && value.photos.length<6 && <Surface style={{ gap: 12 }}>
      <Text style={{ fontWeight: '700' }}>Photos · optional</Text><Text>Share what you observed with the shelter. Photos remain private and are available to an assigned volunteer only after acceptance.</Text>
      {selected && <Image source={{uri:selected.uri}} accessibilityLabel="Selected evidence preview" resizeMode="contain" style={{height:180,width:'100%'}} />}
      <PillButton tone="secondary" label={selected?'Choose a different photo':'Choose a photo'} disabled={busy} onPress={() => void choosePhoto()} />
      {selected && <><NativeField label="Describe this photo" value={alt} onChangeText={setAlt} maxLength={160} editable={!busy} />
        <PillButton label="Upload private photo" loading={busy} disabled={!alt.trim()} onPress={() => void upload()} />
        <TextAction label="Remove selection" onPress={() => { if(!busy)setSelected(null); }} /></>}
    </Surface>}
    {!!error && <Text accessibilityRole="alert" style={{color:c.danger}}>{error}</Text>}
    {value.can_manage && <Surface style={{gap:12}}><Text style={{fontWeight:'700'}}>Shelter response</Text>
      {(r.status==='submitted'?[['triage_rescue_report','Acknowledge and triage']]:r.status==='triaged'?[['start_rescue_response','Start staff response']]:[]).map(([command,label]) =>
        <PillButton key={command} label={label} onPress={() => setAction({command,id:r.id,title:label})} />)}
      {['triaged','in_progress'].includes(r.status) && <PillButton label="Resolve report" onPress={() => setAction({command:'resolve_rescue_report',id:r.id,title:'Resolve rescue report'})} />}
      {open && <PillButton label="Close report" tone="secondary" onPress={() => setAction({command:'close_rescue_report',id:r.id,title:'Close rescue report'})} />}
      {r.status==='triaged' && <TextAction label="Offer a volunteer assignment" href={{pathname:'/dashboard',params:{view:'triage'}}} />}
      {r.status==='resolved' && <PillButton label={value.intake_listing_id?'Open linked animal intake':'Record animal intake'} onPress={() => {
        setActiveShelterId(value.shelter.id);
        router.push({pathname:'/staff/listings/[id]',params:{id:value.intake_listing_id??'new',...(value.intake_listing_id?{}:{rescue:r.id})}});
      }} />}
    </Surface>}
    <Surface><Text style={{fontWeight:'700'}}>Report history</Text>{value.history.map(event => <View key={event.id} style={{gap:4}}>
      <Text>{event.new_state.replaceAll('_',' ')} · {new Date(event.created_at).toLocaleString()}</Text><Text>{event.reason}</Text>
    </View>)}</Surface>
    <ActionDialog action={action} onClose={() => {setAction(null);void cache.invalidateQueries({queryKey:['rescue-journey']});}} />
  </NativePage>;
}
