import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Feather from '@expo/vector-icons/Feather';
import Animated from 'react-native-reanimated';
import { applicationSchema, type ApplicationInput } from '../pets/schemas';
import { api, errorMessage } from '../pets/api';
import { useAuth } from '../auth/provider';
import { useToast } from '../../components/ToastProvider';
import { NativeEmpty, NativePage, PillButton, Surface, TextAction } from '../../components/NativeUI';
import { DisplayText, NativeText as Text, typeScale } from '../../components/NativeTypography';
import { DogMascot } from '../../components/DogMascot';
import { Shimmer } from '../../components/fx';
import { haptics, rise } from '../../components/motion';
import { useTheme } from '../../lib/appearance';
import { ApplyFormField, ApplyProgress, ConsentCheck, NoticeRow } from './components/ApplyControls';
import { useApplicationDrafts } from './useApplicationDrafts';
import { usePersonalProfile } from '../onboarding/usePersonalProfile';

/** Eyebrow, heading and a check that lights up once the section's answers pass validation. */
function SectionHead({ step, title, done }: { step: string; title: string; done: boolean }) {
  const { c } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ color: c.ink3, fontSize: 12 }}>{step}</Text>
      <Text accessibilityRole="header" style={{ fontSize: 17, lineHeight: 22, fontWeight: '600' }}>{title}</Text>
    </View>
    <View accessible accessibilityLabel={done ? 'Section ready' : 'Section not finished'}
      style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
        backgroundColor: done ? c.accent : 'transparent', borderWidth: done ? 0 : 1.5, borderColor: c.lineStrong }}>
      {done && <Feather name="check" size={13} color={c.accentInk} />}
    </View>
  </View>;
}

export default function ApplyScreen() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, loading } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const key = useRef(Crypto.randomUUID());
  const [done, setDone] = useState('');
  const drafts=useApplicationDrafts();const personal=usePersonalProfile();
  const [draftReady,setDraftReady]=useState(false);const [draftNotice,setDraftNotice]=useState('');
  const [draftError,setDraftError]=useState('');const initialized=useRef('');
  const submitting=useRef(false);const saveChain=useRef<Promise<unknown>>(Promise.resolve());
  const pet = useQuery({ queryKey: ['pets', id], queryFn: () => api.pets({}, id) });
  const form = useForm<ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      home: '',
      experience: '',
      care_plan: '',
      contact: user?.email ?? '',
      consent: false,
    },
  });
  const values = form.watch();
  const signature=JSON.stringify(values);
  useEffect(()=>{
    const workspace=`${drafts.workspaceKey}.${id}`;
    if(!user||drafts.isPending||personal.isPending||drafts.error||personal.error||initialized.current===workspace)return;
    const existing=drafts.data?.find(row=>row.listing_id===id);const profile=personal.data;
    const home=[profile?.home.housing,profile?.home.pets&&`Other pets: ${profile.home.pets}`,
      profile?.home.children&&`Children: ${profile.home.children}`].filter(Boolean).join('\n');
    form.reset({home,experience:profile?.home.experience??'',care_plan:'',contact:profile?.contact||user.email||'',
      ...existing?.answers,consent:false});
    if(existing)key.current=existing.idempotency_key;
    initialized.current=workspace;setDraftReady(true);
  },[drafts.workspaceKey,id,drafts.isPending,personal.isPending,drafts.data,personal.data,drafts.error,personal.error,user?.id]);
  function persistDraft(data:ApplicationInput){
    const operation=saveChain.current.catch(()=>{}).then(async()=>{
      const saved=await drafts.saveDraft(id,data);key.current=saved.idempotency_key;
      setDraftNotice('Draft saved. You can continue from My Journey.');setDraftError('');return saved;
    });
    saveChain.current=operation;return operation;
  }
  useEffect(()=>{
    if(!draftReady||done||submitting.current||drafts.isPending||personal.isPending
      ||initialized.current!==`${drafts.workspaceKey}.${id}`)return;
    setDraftNotice('Saving draft…');
    const timer=setTimeout(()=>{if(!submitting.current)void persistDraft(JSON.parse(signature)).catch(e=>{
      setDraftNotice('');setDraftError(errorMessage(e));
    });},700);
    return()=>clearTimeout(timer);
  },[signature,draftReady,done,id,drafts.workspaceKey,drafts.isPending,personal.isPending]);
  // Each answer counts only once it would pass its own validation rule.
  const ready = {
    contact: applicationSchema.shape.contact.safeParse(values.contact).success,
    home: applicationSchema.shape.home.safeParse(values.home).success,
    experience: applicationSchema.shape.experience.safeParse(values.experience).success,
    care_plan: applicationSchema.shape.care_plan.safeParse(values.care_plan).success,
    consent: applicationSchema.shape.consent.safeParse(values.consent).success,
  };
  const readyCount = Object.values(ready).filter(Boolean).length;
  const mutation = useMutation({
    mutationFn: async (data: ApplicationInput) => {
      submitting.current=true;
      await saveChain.current.catch(()=>{});
      return api.submitApplication(id,data,key.current,user!.id);
    },
    onSuccess: (appId) => {
      setDone(appId);
      void drafts.removeDraft(id).catch(()=>{});
      void queryClient.invalidateQueries();
      if (Platform.OS !== 'web') {
        haptics.success();
        showToast({ title: 'Application sent', message: 'Your shelter team will review it.', tone: 'success' });
      }
    },
    onError: (error) => {
      submitting.current=false;
      if (Platform.OS !== 'web') showToast({ title: 'Could not send application', message: errorMessage(error), tone: 'error' });
    },
  });

  if (loading || pet.isLoading || (!!user&&(drafts.isPending||personal.isPending)))
    return <NativePage header>
      <Shimmer style={{ height: 120, borderRadius: 24 }} />
      <Shimmer style={{ height: 110, borderRadius: 28 }} />
      <Shimmer style={{ height: 260, borderRadius: 28 }} />
    </NativePage>;
  if (!user)
    return <NativePage header>
      <NativeEmpty title="Let’s start with an introduction"
        body="Sign in or create an adopter account to apply and follow your adoption journey.">
        <View style={{ marginTop: 8 }}>
          <PillButton label="Sign in to apply" href={{ pathname: '/auth', params: { next: `/pets/${id}/apply` } }} />
        </View>
      </NativeEmpty>
    </NativePage>;
  if (done)
    return <NativePage header contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <Animated.View entering={rise(0)} style={{ alignItems: 'center', gap: 16 }}>
        <View style={{ width: 220, height: 200, alignItems: 'center', justifyContent: 'flex-end' }}>
          <DogMascot size={170} />
        </View>
        <DisplayText accessibilityRole="header" style={[typeScale.title, { textAlign: 'center' }]}>
          A new beginning starts here.
        </DisplayText>
        <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 22, textAlign: 'center' }}>
          Your application is with our shelter team. Follow its progress and any next steps in your dashboard.
        </Text>
      </Animated.View>
      <Animated.View entering={rise(1)} style={{ marginTop: 8 }}>
          <PillButton label="View my applications" href="/activity" />
      </Animated.View>
    </NativePage>;
  if (pet.error||drafts.error||personal.error)
    return <NativePage header>
      <NativeEmpty title="Couldn’t load your application" body={errorMessage(pet.error??drafts.error??personal.error)}>
        <TextAction label="Try again" onPress={() => {void pet.refetch();void drafts.refetch();void personal.refetch();}} />
      </NativeEmpty>
    </NativePage>;
  if (!pet.data?.[0] || pet.data[0].availability !== 'in_care')
    return <NativePage header>
      <NativeEmpty title="Applications are currently closed" body="This pet is no longer available for new applications.">
        <View style={{ marginTop: 8 }}>
          <PillButton label="Browse pets" href="/pets" />
        </View>
      </NativeEmpty>
    </NativePage>;

  return <NativePage header contentContainerStyle={{ gap: 18 }}>
    {/* Title, one reassuring line, and a slim progress bar. */}
    <Animated.View entering={rise(0)} style={{ gap: 6 }}>
      <DisplayText accessibilityRole="header" style={typeScale.title}>{`A home for ${pet.data[0].name}`}</DisplayText>
      <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 21 }}>A person at the shelter reads every application.</Text>
    </Animated.View>

    <Animated.View entering={rise(1)} accessible accessibilityLabel={`${readyCount} of 5 answers ready`} style={{ gap: 8 }}>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.surface2, overflow: 'hidden' }}>
        <View style={{ width: `${(readyCount / 5) * 100}%`, height: 6, borderRadius: 3, backgroundColor: c.accent }} />
      </View>
      <Text style={{ color: c.ink3, fontSize: 12 }}>{readyCount} of 5 done · only you and the shelter can see this</Text>
    </Animated.View>

    <Animated.View entering={rise(3)}>
      <Surface style={{ gap: 16 }}>
        <SectionHead step="Step 1 of 3" title="Contact" done={ready.contact} />
        <ApplyFormField control={form.control} name="contact" label="Email or phone" autoCapitalize="none" required />
      </Surface>
    </Animated.View>

    <Animated.View entering={rise(4)}>
      <Surface style={{ gap: 16 }}>
        <SectionHead step="Step 2 of 3" title="Your home" done={ready.home && ready.experience && ready.care_plan} />
        <ApplyFormField control={form.control} name="home" label="Your home"
          placeholder="Where you live, who lives with you, other pets" multiline required />
        <ApplyFormField control={form.control} name="experience" label="Pet experience"
          placeholder="First-timers welcome" multiline required />
        <ApplyFormField control={form.control} name="care_plan" label="Care plan"
          placeholder="Daily routine, time alone, vet care" multiline required />
      </Surface>
    </Animated.View>

    <Animated.View entering={rise(5)}>
      <Surface style={{ gap: 12 }}>
        <SectionHead step="Step 3 of 3" title="Consent" done={ready.consent} />
        <Controller control={form.control} name="consent" render={({ field }) =>
          <ConsentCheck checked={field.value} onChange={field.onChange}
            label="The shelter may review my answers and contact me." />} />
        {!!form.formState.errors.consent && <NoticeRow tone="error">{form.formState.errors.consent.message}</NoticeRow>}
        <TextAction label="Privacy information" href="/privacy" />
      </Surface>
    </Animated.View>

    <Animated.View entering={rise(6)} style={{ gap: 12 }}>
      {!!draftNotice&&<NoticeRow>{draftNotice}</NoticeRow>}
      {!!draftError&&<NoticeRow tone="error">{draftError}</NoticeRow>}
      {!!mutation.error && <NoticeRow tone="error">{errorMessage(mutation.error)}</NoticeRow>}
      <PillButton label={mutation.isPending ? 'Sending…' : 'Submit application'} disabled={mutation.isPending}
        onPress={form.handleSubmit((data) => mutation.mutate(data), () => haptics.warn())} />
      <View style={{ alignItems: 'center' }}>
        <PillButton compact tone="ghost" label="Save draft" disabled={mutation.isPending||!draftReady}
          onPress={()=>void persistDraft(form.getValues()).catch(e=>setDraftError(errorMessage(e)))}/>
      </View>
      <Text style={{ color: c.ink3, fontSize: 12, textAlign: 'center' }}>The pet is reserved only after the shelter approves.</Text>
    </Animated.View>
  </NativePage>;
}
