import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import * as WebBrowser from 'expo-web-browser';
import type { Session } from '@supabase/supabase-js';
import { authRedirect, useAuth } from './provider';
import { recoveryEmail } from './account-link';
import { accountMergeKey, destinationLogin, finishAccountMerge, mergeLoginFor, type MergeLogin, type MergeSummary } from './merge-account';
import { createAccountMergeClient, isDemo, oauthProviderEnabled, requireClient } from '../../lib/supabase';
import { readDeviceJson, writeDeviceJson } from '../../lib/device-json';
import { NativeEmpty, NativePage, NativeTitle, PillButton, Surface, TextAction } from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { ApplyField } from '../applications/components/ApplyControls';
import { useTheme } from '../../lib/appearance';
import { errorMessage } from '../pets/api';

type Archive = { created_at: string; summary: MergeSummary; guest_profile: Record<string, unknown> | null;
  guest_drafts: { pet_name: string; answers: Record<string, unknown> }[] };
const answerLabels: Record<string, string> = { home: 'Your home', experience: 'Pet care experience', care_plan: 'Care plan', contact: 'Contact', consent: 'Consent' };
function displayAnswer(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.map(displayAnswer).join(', ');
  if (value && typeof value === 'object') return Object.entries(value).map(([key, answer]) => `${key.replaceAll('_', ' ')}: ${displayAnswer(answer)}`).join('\n');
  return value == null || value === '' ? 'Not provided' : String(value);
}
export default function MergeAccountScreen() {
  const { user, demoDataEnabled, refresh } = useAuth();
  const router = useRouter();
  const { c } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState<MergeLogin | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const live = !!user && !isDemo && !demoDataEnabled;
  useEffect(() => {
    let active = true;
    setLoading(true);
    if (!live || !user) { setLoading(false); return; }
    void readDeviceJson<MergeLogin>(accountMergeKey).then(saved => {
      if (active) setPending(mergeLoginFor(user.id, saved));
    }).catch(e => { if (active) setError(errorMessage(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, live]);
  const googleEnabled = useQuery({ queryKey: ['oauth-google'], enabled: live && !!user?.isGuest,
    queryFn: () => oauthProviderEnabled('google'), staleTime: 300_000 });
  const history = useQuery({
    queryKey: ['account-merge-history', user?.id, 'live'],
    enabled: live && !user?.isGuest,
    queryFn: async () => {
      const result = await requireClient().rpc('get_my_account_merges');
      if (result.error) throw result.error;
      return result.data as unknown as Archive[];
    },
  });
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await task(); }
    catch(e) { setError(e instanceof z.ZodError ? e.issues[0].message : errorMessage(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  /** Checks the destination login and keeps it for review; the guest session is untouched. */
  async function rememberDestination(session: Session | null, fallbackEmail: string) {
    if (!user) throw new Error('Keep your live guest profile open.');
    const saved = destinationLogin(user, session, pending, fallbackEmail);
    // SecureStore retains a resumable login if the app closes during the operation.
    await writeDeviceJson(accountMergeKey, saved);
    setPending(saved);
  }
  async function signIn() {
    if (!user?.isGuest || !live) throw new Error('Keep your live guest profile open.');
    const target = createAccountMergeClient();
    try {
      const result = await target.auth.signInWithPassword({ email: recoveryEmail(email), password });
      if (result.error) throw result.error;
      await rememberDestination(result.data.session, email.trim());
      setPassword('');
    } finally { target.auth.stopAutoRefresh(); }
  }
  /**
   * Existing accounts that only use Google. The browser login runs on the isolated
   * merge client, so its code exchange never replaces the open guest session.
   */
  async function signInWithGoogle() {
    if (!user?.isGuest || !live) throw new Error('Keep your live guest profile open.');
    if (!(await oauthProviderEnabled('google'))) throw new Error('Google sign-in is not enabled for PawLink yet.');
    const target = createAccountMergeClient();
    try {
      const redirectTo = authRedirect();
      const { data, error } = await target.auth.signInWithOAuth({ provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true } });
      if (error) throw error;
      if (!data.url) throw new Error('The Google sign-in page could not be opened.');
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return;
      const callback = new URL(result.url);
      const failure = callback.searchParams.get('error_description');
      if (failure) throw new Error(failure);
      const code = callback.searchParams.get('code');
      if (!code) throw new Error('Google did not return a sign-in code. Try again.');
      const exchanged = await target.auth.exchangeCodeForSession(code);
      if (exchanged.error) throw exchanged.error;
      await rememberDestination(exchanged.data.session, '');
    } finally { target.auth.stopAutoRefresh(); }
  }
  async function combine() {
    if (!pending || !user?.isGuest || !live || pending.guestId !== user.id)
      throw new Error('Sign in to your destination account first.');
    const target = createAccountMergeClient();
    try {
      const restored = await target.auth.setSession(pending);
      if (restored.error) throw restored.error;
      const session = restored.data.session;
      if (!session || session.user.id !== pending.targetId || session.user.is_anonymous)
        throw new Error('Sign in to the same destination account again.');
      const source = await requireClient().auth.getSession();
      if (source.error) throw source.error;
      if (source.data.session?.user.id !== pending.guestId)
        throw new Error('Your current session changed. Reopen account recovery.');
      const saved = { ...pending, access_token: session.access_token,
        refresh_token: session.refresh_token, started: true };
      await writeDeviceJson(accountMergeKey, saved); setPending(saved);
      await finishAccountMerge(pending.targetId, {
        merge: async () => {
          const result = await target.functions.invoke('merge-guest-account', {
            body: { guest_access_token: source.data.session!.access_token },
          });
          if (result.error) {
            const body = await result.error.context?.json?.().catch(() => null);
            throw new Error(body?.error?.message ?? 'The merge could not be confirmed. Retry here to safely resume.');
          }
          return result.data as MergeSummary;
        },
        activate: async () => {
          const result = await requireClient().auth.setSession(session);
          if (result.error) throw result.error;
        },
        clear: () => writeDeviceJson(accountMergeKey, null),
      });
      await refresh(); router.replace('/merge-account');
    } finally { target.auth.stopAutoRefresh(); }
  }
  if (!live) return <NativePage header><NativeEmpty title="Use your live account"
    body="Return to live data to save guest records to an existing account." /><TextAction label="Back to profile" href="/profile" /></NativePage>;
  return <NativePage header contentContainerStyle={{ gap: 18 }}>
    <NativeTitle title={user?.isGuest ? 'Use an existing account' : 'Combined account history'} />
    {!!error && <Text accessibilityRole="alert" style={{ color: c.danger }}>{error}</Text>}
    {loading ? <Text>Checking saved progress…</Text> : user?.isGuest ? <>
      <Text style={{ color: c.ink2, lineHeight: 23 }}>Sign in to your existing account here. Your guest profile stays open until you confirm and your records are saved.</Text>
      {pending ? <Surface style={{ gap: 14 }}>
        <Text style={{ fontWeight: '700', fontSize: 18 }}>Combine with {pending.email}</Text>
        <Text style={{ lineHeight: 22 }}>Saved pets, shelter conversations, applications, appointments, rescue reports, and volunteer requests will move to this account. Completed adoptions stay in your history.</Text>
        <Text style={{ lineHeight: 22 }}>Your existing completed profile and drafts take priority. Guest answers remain in combined account history. Duplicate active applications close with a recorded reason, preserving an existing reservation.</Text>
        <Text style={{ lineHeight: 22 }}>This combines the records permanently. You will continue using the account above.</Text>
        <PillButton label={pending.started ? 'Retry and continue to my account' : 'Confirm and combine my records'} loading={busy} onPress={() => void run(combine)} />
        {!pending.started && <TextAction label="Use a different account" onPress={() => void run(async () => {
          await writeDeviceJson(accountMergeKey, null); setPending(null);
        })} />}
        {pending.started && <Text style={{ color: c.ink2 }}>If your login expired, sign in to the same account below, then retry. Retrying keeps one copy of your records.</Text>}
      </Surface> : null}
      {(!pending || pending.started) && <Surface style={{ gap: 14 }}>
        <ApplyField label="Existing account email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" />
        <ApplyField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" textContentType="password" />
        <PillButton label="Sign in to review" loading={busy} onPress={() => void run(async () => {
          if (pending?.started && recoveryEmail(email) !== pending.email.toLowerCase())
            throw new Error('Use the same destination account to resume this merge.');
          await signIn();
        })} />
        {googleEnabled.data && <>
          <Text style={{ color: c.ink2, textAlign: 'center' }}>or</Text>
          <PillButton tone="secondary" label="Sign in with Google to review" loading={busy} onPress={() => void run(signInWithGoogle)} />
          <Text style={{ color: c.ink2, fontSize: 12, lineHeight: 17 }}>
            For an existing PawLink account that uses Google. If you have never used Google with PawLink, choose Save my account instead to keep this same profile.
          </Text>
        </>}
      </Surface>}
    </> : <>
      <Text style={{ color: c.ink2 }}>Your adoption records are available in My Journey and Messages. Answers retained from a guest profile appear below.</Text>
      {history.isPending && <Text>Loading account history…</Text>}
      {history.error && <><Text accessibilityRole="alert">{errorMessage(history.error)}</Text><TextAction label="Try again" onPress={() => void history.refetch()} /></>}
      {history.data?.length === 0 && <Text>No guest profiles have been combined with this account.</Text>}
      {history.data?.map((entry, i) => <Surface key={`${entry.created_at}-${i}`} style={{ gap: 12 }}>
        <Text style={{ fontWeight: '700' }}>Combined on {new Date(entry.created_at).toLocaleDateString()}</Text>
        <Text>{entry.summary.applications} applications · {entry.summary.messages} messages · {entry.summary.saved_pets} saved pets</Text>
        {!!entry.summary.duplicates_closed && <Text>{entry.summary.duplicates_closed} duplicate active applications closed; their history is retained.</Text>}
        {!!entry.guest_profile && <>
          <Text style={{ fontWeight: '700' }}>Previous guest profile</Text>
          {(['full_name', 'age', 'city', 'contact', 'species', 'pet_ages', 'pet_sizes', 'home'] as const).map(field =>
            <Text selectable key={field}>{({ full_name: 'Name', age: 'Age', city: 'City', contact: 'Contact', species: 'Pet interests', pet_ages: 'Preferred ages', pet_sizes: 'Preferred sizes', home: 'Your home' })[field]}: {displayAnswer(entry.guest_profile![field])}</Text>)}
        </>}
        {entry.guest_drafts.map((draft, j) => <Surface tone="sunken" key={j}>
          <Text style={{ fontWeight: '700' }}>Saved answers for {draft.pet_name}</Text>
          {Object.entries(draft.answers).map(([field, answer]) => <Text selectable key={field}>{answerLabels[field] ?? field.replaceAll('_', ' ')}: {displayAnswer(answer)}</Text>)}
        </Surface>)}
      </Surface>)}
      <TextAction label="My Journey" href="/activity" />
    </>}
    <TextAction label="Login and recovery" href="/save-account" />
  </NativePage>;
}
