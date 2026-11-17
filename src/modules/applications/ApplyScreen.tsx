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
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '700', letterSpacing: 0.6 }}>{step}</Text>
      <Text accessibilityRole="header" style={typeScale.headline}>{title}</Text>
    </View>
    <View accessible accessibilityLabel={done ? 'Section ready' : 'Section not finished'}
      style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center',
        backgroundColor: done ? c.accent : 'transparent', borderWidth: done ? 0 : 1.5, borderColor: c.lineStrong,
        boxShadow: done ? `0px 0px 12px ${c.glow}` : undefined }}>
      {done && <Feather name="check" size={15} color={c.accentInk} />}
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
    <Animated.View entering={rise(0)} style={{ gap: 8 }}>
      <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '700', letterSpacing: 0.8 }}>A CONVERSATION, NOT A COMPETITION</Text>
      <DisplayText accessibilityRole="header" style={typeScale.title}>{`A home for ${pet.data[0].name}.`}</DisplayText>
      <Text style={{ color: c.ink2, fontSize: 15, lineHeight: 22 }}>
        Tell us about the life you’d share. There is no automated score; a person on our shelter team will review your application.
      </Text>
    </Animated.View>

    <Animated.View entering={rise(1)}>
      <ApplyProgress ready={readyCount} total={5} />
    </Animated.View>

    <Animated.View entering={rise(2)}>
      <NoticeRow>Your answers and contact details are visible only to you and authorized shelter staff.</NoticeRow>
    </Animated.View>

    <Animated.View entering={rise(3)}>
      <Surface style={{ gap: 16 }}>
        <SectionHead step="1 OF 3 · CONTACT" title="How can we reach you?" done={ready.contact} />
        <ApplyFormField control={form.control} name="contact" label="Contact email or phone" autoCapitalize="none" required />
      </Surface>
    </Animated.View>

    <Animated.View entering={rise(4)}>
      <Surface style={{ gap: 16 }}>
        <SectionHead step="2 OF 3 · YOUR HOME" title="About your home" done={ready.home && ready.experience && ready.care_plan} />
        <ApplyFormField control={form.control} name="home" label="Tell us about your home"
          placeholder="Your living space, household members, and any other pets…" multiline required />
        <ApplyFormField control={form.control} name="experience" label="What is your experience with pets?"
          placeholder="First-time adopters are welcome. Tell us what you know and where you’d like support." multiline required />
        <ApplyFormField control={form.control} name="care_plan" label="How would you care for your new companion?"
          placeholder="Daily routine, time alone, exercise, and veterinary care…" multiline required />
      </Surface>
    </Animated.View>

    <Animated.View entering={rise(5)}>
      <Surface style={{ gap: 12 }}>
        <SectionHead step="3 OF 3 · REVIEW AND CONSENT" title="Your consent" done={ready.consent} />
        <Controller control={form.control} name="consent" render={({ field }) =>
          <ConsentCheck checked={field.value} onChange={field.onChange}
            label="I understand the shelter will review these answers and contact me about my application. I have read the privacy information." />} />
        {!!form.formState.errors.consent && <NoticeRow tone="error">{form.formState.errors.consent.message}</NoticeRow>}
        <View style={{ alignItems: 'flex-start' }}>
          <PillButton compact tone="ghost" icon="file-text" label="Read privacy information" href="/privacy" />
        </View>
      </Surface>
    </Animated.View>

    <Animated.View entering={rise(6)} style={{ gap: 12 }}>
      {!!draftNotice&&<NoticeRow>{draftNotice}</NoticeRow>}
      {!!draftError&&<NoticeRow tone="error">{draftError}</NoticeRow>}
      <PillButton tone="secondary" label="Save draft" disabled={mutation.isPending||!draftReady}
        onPress={()=>void persistDraft(form.getValues()).catch(e=>setDraftError(errorMessage(e)))}/>
      {!!mutation.error && <NoticeRow tone="error">{errorMessage(mutation.error)}</NoticeRow>}
      <PillButton label={mutation.isPending ? 'Sending…' : 'Submit application'} disabled={mutation.isPending}
        onPress={form.handleSubmit((data) => mutation.mutate(data), () => haptics.warn())} />
      <Text style={{ color: c.ink2, fontSize: 12, lineHeight: 19 }}>
        Submitting does not reserve a pet. A reservation begins after staff approval; adoption is final only when handover is complete.
      </Text>
    </Animated.View>
  </NativePage>;
}
