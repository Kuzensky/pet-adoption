import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { z } from 'zod';
import { useAuth, authRedirect } from './provider';
import { isDemo, oauthProviderEnabled, requireClient } from '../../lib/supabase';
import { readDeviceJson, writeDeviceJson } from '../../lib/device-json';
import {
  accountLinkKey,
  emailLinkVerified,
  pendingLinkFor,
  recoveryEmail,
  recoveryPassword,
  type PendingAccountLink,
} from './account-link';
import { completeAuthCallback } from './complete-callback';
import { authRouteKey, routeForCallback, type PendingAuthRoute } from './callback-route';
import { ApplyField } from '../applications/components/ApplyControls';
import {
  NativePage,
  NativeTitle,
  NativeEmpty,
  PillButton,
  Surface,
  TextAction,
} from '../../components/NativeUI';
import { NativeText as Text } from '../../components/NativeTypography';
import { useTheme } from '../../lib/appearance';
import { errorMessage } from '../pets/api';

WebBrowser.maybeCompleteAuthSession();
export default function SaveAccountScreen() {
  const { user, refresh, demoDataEnabled } = useAuth();
  const { c } = useTheme();
  const [pending, setPending] = useState<PendingAccountLink | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [nonce, setNonce] = useState('');
  const [needsNonce, setNeedsNonce] = useState(false);
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [google, setGoogle] = useState(false);
  const checking = useRef(0);
  async function check() {
    const generation = ++checking.current;
    if (!user || isDemo || demoDataEnabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const saved = pendingLinkFor(
        user.id,
        await readDeviceJson<PendingAccountLink>(accountLinkKey),
      );
      const { data, error } = await requireClient().auth.getUser();
      if (error) throw error;
      if (generation !== checking.current || data.user?.id !== user.id) return;
      setPending(saved);
      if (saved?.email) setEmail(saved.email);
      setVerified(!!(saved && data.user && emailLinkVerified(data.user, saved)));
      if (
        saved?.method === 'google' &&
        data.user?.id === saved.userId &&
        !data.user.is_anonymous &&
        data.user.identities?.some((identity) => identity.provider === 'google')
      ) {
        await writeDeviceJson(accountLinkKey, null);
        setPending(null);
        setNotice(
          'Google is linked. Your profile and adoption records are saved under the same account.',
        );
      }
      await refresh();
    } catch (e) {
      if (generation === checking.current) setError(errorMessage(e));
    } finally {
      if (generation === checking.current) setLoading(false);
    }
  }
  useFocusEffect(
    useCallback(() => {
      void check();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void check();
      });
      return () => {
        checking.current++;
        sub.remove();
      };
    }, [user?.id, demoDataEnabled]),
  );
  useEffect(() => {
    let alive = true;
    void oauthProviderEnabled('google')
      .then((value) => {
        if (alive) setGoogle(value);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (e) {
      setError(e instanceof z.ZodError ? e.issues[0].message : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function sendEmail() {
    const address = recoveryEmail(email);
    const session = (await requireClient().auth.getSession()).data.session;
    if (!session || session.user.id !== user?.id)
      throw new Error('Your session changed. Reopen account recovery.');
    const operation: PendingAccountLink = {
      userId: session.user.id,
      email: address,
      method: 'email',
      startedAt: new Date().toISOString(),
    };
    await writeDeviceJson(accountLinkKey, operation);
    setPending(operation);
    await writeDeviceJson(authRouteKey, {
      kind: 'link',
      destination: '/save-account',
      userId: session.user.id,
      createdAt: new Date().toISOString(),
    } satisfies PendingAuthRoute);
    const { error } = await requireClient().auth.updateUser(
      { email: address },
      { emailRedirectTo: authRedirect() },
    );
    if (error) throw error;
    setNotice(
      'Check your email. Open the verification link or enter its code below, then set a password here. Keep this guest session signed in.',
    );
  }
  async function verify() {
    if (!pending || pending.method !== 'email')
      throw new Error('Request a verification email first.');
    const token = code.replace(/\s/g, '');
    if (!/^\d{6,12}$/.test(token)) throw new Error('Enter the verification code from your email.');
    const original = (await requireClient().auth.getSession()).data.session;
    const { data, error } = await requireClient().auth.verifyOtp({
      email: pending.email,
      token,
      type: 'email_change',
    });
    if (error) throw error;
    if (data.user && data.user.id !== pending.userId) {
      if (original) {
        const restored = await requireClient().auth.setSession(original);
        if (restored.error) throw restored.error;
      }
      throw new Error('That code belongs to another account. Your guest session was kept.');
    }
    await check();
  }
  async function savePassword() {
    const value = recoveryPassword(password);
    if (value !== confirm) throw new Error('The passwords do not match.');
    const { data, error } = await requireClient().auth.getUser();
    if (error) throw error;
    if (!pending || !data.user || !emailLinkVerified(data.user, pending))
      throw new Error('Verify this email before setting a password.');
    const updated = await requireClient().auth.updateUser({
      password: value,
      ...(needsNonce ? { nonce: nonce.replace(/\s/g, '') } : {}),
    });
    if (updated.error?.code === 'reauthentication_needed') {
      const challenge = await requireClient().auth.reauthenticate();
      if (challenge.error) throw challenge.error;
      setNeedsNonce(true);
      setNotice(
        'A security code was sent to your verified email. Enter it below to finish saving your password.',
      );
      return;
    }
    if (updated.error) throw updated.error;
    await writeDeviceJson(accountLinkKey, null);
    await writeDeviceJson(authRouteKey, null);
    setPending(null);
    setVerified(false);
    setPassword('');
    setConfirm('');
    setNonce('');
    setNeedsNonce(false);
    await refresh();
    setNotice(
      'Your account is saved. You can now sign in with this email and password on another device. Your adoption records stayed with the same identity.',
    );
  }
  async function linkGoogle() {
    if (!user?.isGuest) throw new Error('Use your existing login to access this account.');
    const operation: PendingAccountLink = {
      userId: user.id,
      email: '',
      method: 'google',
      startedAt: new Date().toISOString(),
    };
    await writeDeviceJson(accountLinkKey, operation);
    setPending(operation);
    const redirectTo = authRedirect();
    await writeDeviceJson(authRouteKey, {
      kind: 'link',
      destination: '/save-account',
      userId: user.id,
      createdAt: new Date().toISOString(),
    } satisfies PendingAuthRoute);
    const client = requireClient();
    const { data, error } = await client.auth.linkIdentity({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
    });
    if (error) throw error;
    if (Platform.OS === 'web') return;
    if (!data.url) throw new Error('The Google link page could not be opened.');
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success') return;
    const callback = new URL(result.url);
    const failure = callback.searchParams.get('error_description');
    if (failure) throw new Error(failure);
    const callbackCode = callback.searchParams.get('code');
    if (callbackCode)
      await routeForCallback(callbackCode, () => readDeviceJson<PendingAuthRoute>(authRouteKey));
    await completeAuthCallback(
      client.auth,
      { code: callbackCode, flowId: callback.searchParams.get('sb_flow_id') },
      user.id,
    );
    await writeDeviceJson(authRouteKey, null);
    await check();
  }
  if (!user)
    return (
      <NativePage header>
        <NativeEmpty
          title="Start with your profile"
          body="Continue as a guest or sign in before managing your recovery login."
        >
          <TextAction label="Welcome" href="/welcome" />
        </NativeEmpty>
      </NativePage>
    );
  if (isDemo || demoDataEnabled)
    return (
      <NativePage header>
        <NativeTitle title="Save my account" />
        <Text>
          Return to live data in Settings to manage your actual login. Project demo never changes
          account credentials.
        </Text>
        <TextAction label="Settings" href="/settings" />
      </NativePage>
    );
  if (user.mergedInto) return <NativePage header><NativeTitle title="Continue to your saved account" />
    <Text>Your guest records were combined with your existing account. Sign in to that account to finish switching this device.</Text>
    <PillButton label="Continue to my account" href="/merge-account" />
  </NativePage>;
  return (
    <NativePage header contentContainerStyle={{ gap: 18 }}>
      <NativeTitle
        title={user.isGuest ? 'Save my account' : 'Login and recovery'}
        eyebrow="KEEP YOUR ADOPTION JOURNEY"
      />
      <Text style={{ color: c.ink2, lineHeight: 23 }}>
        Adding a recovery login keeps this profile, your shelter conversations, saved pets,
        applications, and adoption history together.
      </Text>
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {error}
        </Text>
      )}
      {!!notice && (
        <Surface>
          <Text accessibilityLiveRegion="polite" style={{ lineHeight: 22 }}>
            {notice}
          </Text>
        </Surface>
      )}
      {loading ? (
        <Text>Checking your account…</Text>
      ) : verified ? (
        <Surface style={{ gap: 14 }}>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>
            Email verified · set your password
          </Text>
          <Text>{pending?.email}</Text>
          <ApplyField
            label="Password · at least 12 characters"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            textContentType="newPassword"
          />
          <ApplyField
            label="Confirm password"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            autoCapitalize="none"
            textContentType="newPassword"
          />
          {needsNonce && (
            <View style={{ gap: 10 }}>
              <ApplyField
                label="Security code from your verified email"
                value={nonce}
                onChangeText={setNonce}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                maxLength={12}
              />
              <TextAction
                label="Send a new security code"
                onPress={() =>
                  void run(async () => {
                    const challenge = await requireClient().auth.reauthenticate();
                    if (challenge.error) throw challenge.error;
                    setNotice('A new security code was sent to your verified email.');
                  })
                }
              />
            </View>
          )}
          <PillButton
            label="Save recovery login"
            loading={busy}
            onPress={() => void run(savePassword)}
          />
        </Surface>
      ) : user.isGuest ? (
        <>
          <Surface style={{ gap: 14 }}>
            <Text style={{ fontSize: 18, fontWeight: '700' }}>Add an email login</Text>
            <ApplyField
              label="Email address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="emailAddress"
            />
            <PillButton
              label={
                pending?.method === 'email' ? 'Send another verification email' : 'Verify email'
              }
              loading={busy}
              onPress={() => void run(sendEmail)}
            />
            {pending?.method === 'email' && (
              <>
                <Text style={{ color: c.ink2 }}>Verification requested for {pending.email}</Text>
                <ApplyField
                  label="Verification code"
                  value={code}
                  onChangeText={setCode}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  maxLength={12}
                />
                <PillButton
                  label="Verify code"
                  tone="secondary"
                  loading={busy}
                  onPress={() => void run(verify)}
                />
                <TextAction
                  label="I opened the email link · check again"
                  onPress={() => void run(check)}
                />
              </>
            )}
          </Surface>
          {google && (
            <PillButton
              label="Link Google to this guest profile"
              tone="secondary"
              loading={busy}
              onPress={() => void run(linkGoogle)}
            />
          )}
          <Text style={{ color: c.ink2, lineHeight: 21 }}>
            Use a new email or Google login for this profile. If a login is already attached to
            another account, your current guest profile stays signed in.
          </Text>
          <TextAction label="Already have an account? Combine my records" href="/merge-account" />
        </>
      ) : (
        <Surface style={{ gap: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>Your account has a recovery login</Text>
          <Text>{user.email || 'Use the provider you linked to this account.'}</Text>
          <Text style={{ color: c.ink2, lineHeight: 22 }}>
            Sign in with that login on another device to continue the same journey.
          </Text>
          <TextAction
            label="Change a forgotten password"
            href={{ pathname: '/auth', params: { mode: 'reset' } }}
          />
        </Surface>
      )}
      <TextAction label="Back to profile" href="/profile" />
      {!user.isGuest && <TextAction label="Combined account history" href="/merge-account" />}
    </NativePage>
  );
}
