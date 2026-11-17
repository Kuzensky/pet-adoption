import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { Link, Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { z } from 'zod';
import { isDemo, oauthProviderEnabled, requireClient } from '../../lib/supabase';
import { authRedirect, useAuth } from './provider';
import { Page, TitleBlock, Card, Field, Button, Notice, Body, styles } from '../../components/ui';
import { radius, space } from '../../lib/theme';
import { useTheme } from '../../lib/appearance';
import { errorMessage } from '../pets/api';
import type { Role } from '../pets/types';
import { NativePage, PillButton } from '../../components/NativeUI';
import { DisplayText, NativeText as Text, typeScale } from '../../components/NativeTypography';
import { PressScale, reflow, rise } from '../../components/motion';
import { GlowingMark } from '../onboarding/GlowingMark';
import { GlowField } from './AuthField';
import { completeAuthCallback } from './complete-callback';
import { readDeviceJson,writeDeviceJson } from '../../lib/device-json';
import { authRouteKey,routeForCallback,type PendingAuthRoute } from './callback-route';

WebBrowser.maybeCompleteAuthSession();

function GoogleLogo({ size = 20 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 18 18" accessibilityLabel="Google">
    <Path fill="#4285F4" d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844c-.209 1.125-.843 2.078-1.797 2.717v2.258h2.909C16.656 14.255 17.64 11.383 17.64 9.205Z" />
    <Path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.909-2.258c-.805.54-1.835.859-3.047.859-2.344 0-4.329-1.585-5.037-3.71H.956v2.333C2.437 15.983 5.482 18 9 18Z" />
    <Path fill="#FBBC05" d="M3.963 10.711A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.281-1.711V4.956H.956A9 9 0 0 0 0 9c0 1.452.348 2.827.956 4.044l3.007-2.333Z" />
    <Path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.442 1.345l2.581-2.581C13.464.892 11.426 0 9 0 5.482 0 2.437 2.017.956 4.956l3.007 2.333C4.671 5.164 6.656 3.58 9 3.58Z" />
  </Svg>;
}

/**
 * A form row that slides in when a mode adds it, fades out when a mode drops
 * it, and glides when rows above it change.
 */
function Slot({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <Animated.View entering={FadeInDown.duration(280)} exiting={FadeOut.duration(160)}
    layout={reflow} style={style}>{children}</Animated.View>;
}

export default function AuthScreen() {
  const params = useLocalSearchParams<{ next?: string; mode?: string; welcome?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { demoLogin,user } = useAuth();
  const { c } = useTheme();
  const [mode, setMode] = useState(
    ['password', 'reset', 'register'].includes(params.mode || '') ? params.mode! : 'signin',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    if (!isDemo) void oauthProviderEnabled('google').then(enabled => {
      if (active) setGoogleEnabled(enabled);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const destination =
    params.next?.startsWith('/') && !params.next.startsWith('//') ? params.next : Platform.OS === 'web' ? '/dashboard' : '/';
  async function submit() {
    if(user?.isGuest){router.replace('/save-account');return;}
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (mode !== 'password') z.email('Enter a valid email address.').parse(email.trim());
      if (mode === 'register' || mode === 'password')
        z.string().min(12, 'Use at least 12 characters for your password.').parse(password);
      const client = requireClient();
      if (mode === 'register') {
        await writeDeviceJson(authRouteKey,{kind:'signin',destination,createdAt:new Date().toISOString()} satisfies PendingAuthRoute);
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: authRedirect() },
        });
        if (error) throw error;
        if (data.session) { router.replace(destination as Href); return; }
        setMessage('Check your email to verify your account, then return here to sign in.');
      } else if (mode === 'reset') {
        await writeDeviceJson(authRouteKey,{kind:'reset',destination:'/auth?mode=password',createdAt:new Date().toISOString()} satisfies PendingAuthRoute);
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: authRedirect(),
        });
        if (error) throw error;
        setMessage('If that email has an account, a password reset link is on its way.');
      } else if (mode === 'password') {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        await client.auth.signOut({ scope: 'global' });
        setMode('signin');
        setPassword('');
        setMessage('Your password has been updated. Sign in with the new password.');
      } else {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        router.replace(destination as Href);
      }
    } catch (e) {
      setError(e instanceof z.ZodError ? e.issues[0].message : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    setBusy(true);
    setError('');
    try {
      z.email().parse(email);
      const { error } = await requireClient().auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: authRedirect() },
      });
      if (error) throw error;
      setMessage('Verification email requested. Check your inbox.');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function signInWithGoogle() {
    if(user?.isGuest){router.replace('/save-account');return;}
    setError('');
    setMessage('');
    setSocialBusy(true);
    try {
      if (!(await oauthProviderEnabled('google'))) {
        throw new Error('Google sign-in is not enabled for this project yet. Please use email and password.');
      }
      const redirectTo = authRedirect();
      await writeDeviceJson(authRouteKey,{kind:'signin',destination,createdAt:new Date().toISOString()} satisfies PendingAuthRoute);
      const client = requireClient();
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== 'web',
        },
      });
      if (error) throw error;
      if (Platform.OS === 'web') return;
      if (!data.url) throw new Error('The sign-in page could not be opened.');
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return;
      const callback = new URL(result.url);
      const callbackError = callback.searchParams.get('error_description');
      if (callbackError) throw new Error(callbackError);
      const code = callback.searchParams.get('code');
      if (!code) throw new Error('The sign-in response was incomplete. Please try again.');
      await routeForCallback(code,()=>readDeviceJson<PendingAuthRoute>(authRouteKey));
      await completeAuthCallback(client.auth,{code,flowId:callback.searchParams.get('sb_flow_id')});
      await writeDeviceJson(authRouteKey,null);
      router.replace(destination as Href);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSocialBusy(false);
    }
  }
  const titles: Record<string, string> = {
    signin: 'Welcome back, kind human.',
    register: 'Your next chapter starts here.',
    reset: 'Let’s get you back in.',
    password: 'Choose a new password.',
  };
  if (Platform.OS !== 'web') {
    const action = mode === 'signin' ? 'Login' : mode === 'register' ? 'Create account' :
      mode === 'reset' ? 'Send reset link' : 'Update password';
    const heading = mode === 'signin' ? 'Login' : mode === 'register' ? 'Create your account' :
      mode === 'reset' ? 'Reset your password' : 'Choose a new password';
    const showSocial = googleEnabled && (mode === 'signin' || mode === 'register');
    const working = busy || socialBusy;
    const switchMode = (next: string) => { setMode(next); setError(''); setMessage(''); };
    return <>
    <Stack.Screen options={{ headerShown: false }} />
    <NativePage contentContainerStyle={{ paddingTop: Math.max(insets.top + 8, 40), paddingBottom: 42, gap: 0 }}>
      <View style={{ width: '100%', maxWidth: 390, alignSelf: 'center', gap: 16 }}>
        {/* Hero: the glowing mark. */}
        <Animated.View entering={rise(0)} style={{ height: 168, alignItems: 'center', justifyContent: 'center' }}>
          <GlowingMark size={88} />
        </Animated.View>
        <Animated.View entering={rise(1)} style={{ alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <Text style={{ color: c.ink2, fontSize: 12, fontWeight: '700', letterSpacing: 2 }}>PAWLINK</Text>
          <DisplayText accessibilityRole="header" style={[typeScale.title, { textAlign: 'center' }]}>{heading}</DisplayText>
          {mode !== 'signin' && <Text style={{ color: c.ink2, fontSize: 14, lineHeight: 20,
            textAlign: 'center', maxWidth: 310 }}>{titles[mode]}</Text>}
        </Animated.View>

        {isDemo ? <Animated.View entering={rise(2)} style={{ gap: 10 }}>
          <View style={{ borderRadius: 20, backgroundColor: c.accentSoft, paddingHorizontal: 16, paddingVertical: 14 }}>
            <Text style={{ fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
              Choose a sample role to explore the PawLink demo.
            </Text>
          </View>
          {(['adopter', 'staff', 'admin', 'volunteer'] as Role[]).map(role => <PillButton key={role} tone="secondary" icon="user"
            label={`Explore as ${role[0].toUpperCase()}${role.slice(1)}`}
            onPress={() => { demoLogin(role); router.replace(destination as Href); }} />)}
        </Animated.View> : <Animated.View entering={rise(2)} style={{ gap: 12 }}>
          {mode !== 'password' && <Slot><GlowField icon="mail" placeholder="Email" value={email}
            onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
            autoComplete="email" maxLength={200} /></Slot>}
          {mode !== 'reset' && <Slot><GlowField icon="lock"
            placeholder={mode === 'password' ? 'New password' : 'Password'} value={password}
            onChangeText={setPassword} secureTextEntry={!passwordVisible} autoCapitalize="none"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            onToggleSecure={() => setPasswordVisible(current => !current)} onSubmitEditing={() => void submit()} /></Slot>}
          {mode !== 'signin' && mode !== 'reset' && <Slot><Text style={{ color: c.ink2,
            fontSize: 12, marginLeft: 18 }}>Use at least 12 characters.</Text></Slot>}
          {mode === 'signin' && <Slot style={{ alignSelf: 'center' }}><PressScale accessibilityRole="button"
            onPress={() => switchMode('reset')}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' }}>
              Forgot password?
            </Text>
          </PressScale></Slot>}
          {!!error && <Slot style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 20, backgroundColor: c.dangerSoft }}>
            <Feather name="alert-circle" size={16} color={c.danger} style={{ marginTop: 1 }} />
            <Text accessibilityRole="alert" style={{ flex: 1, color: c.danger, fontSize: 13, lineHeight: 19 }}>{error}</Text>
          </Slot>}
          {!!message && <Slot style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 20, backgroundColor: c.accentSoft }}>
            <Feather name="check-circle" size={16} color={c.accentText} style={{ marginTop: 1 }} />
            <Text accessibilityRole="alert" style={{ flex: 1, fontSize: 13, lineHeight: 19 }}>{message}</Text>
          </Slot>}
          <Slot><PillButton tone="primary" label={action} loading={busy} disabled={socialBusy}
            onPress={() => void submit()} /></Slot>
        </Animated.View>}

        {showSocial && <Animated.View entering={rise(3)} layout={reflow} style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ height: 1, flex: 1, backgroundColor: c.line }} />
            <Text style={{ color: c.ink3, fontSize: 13 }}>or</Text>
            <View style={{ height: 1, flex: 1, backgroundColor: c.line }} />
          </View>
          <PressScale accessibilityRole="button" disabled={working} haptic="soft"
            onPress={() => void signInWithGoogle()}
            style={{ minHeight: 56, borderRadius: radius.pill, backgroundColor: c.surface, borderWidth: 1,
              borderColor: c.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
              opacity: socialBusy ? 0.65 : 1 }}>
            {socialBusy ? <ActivityIndicator color={c.ink} /> : <GoogleLogo />}
            <Text style={{ fontSize: 15, fontWeight: '700' }}>Continue with Google</Text>
          </PressScale>
        </Animated.View>}

        {mode === 'signin' && <Animated.View entering={rise(4)} layout={reflow}>
          <PillButton tone="secondary" icon="user" label="Continue as guest" href={{ pathname: '/welcome', params: { next: destination } }} />
        </Animated.View>}

        <Animated.View entering={rise(5)} layout={reflow} style={{ alignItems: 'center' }}>
          {!isDemo && <>
            {(mode === 'signin' || mode === 'register') && !!message && !!email && <PressScale accessibilityRole="button"
              disabled={busy} onPress={() => void resend()} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ fontSize: 13, fontWeight: '700' }}>Resend verification email</Text>
            </PressScale>}
            <PressScale accessibilityRole="button"
              onPress={() => switchMode(mode === 'signin' ? 'register' : 'signin')}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ color: c.ink2, fontSize: 13 }}>
                {mode === 'signin' ? 'Need an account? ' : 'Already have an account? '}
                <Text style={{ fontWeight: '700' }}>{mode === 'signin' ? 'Sign up' : 'Log in'}</Text>
              </Text>
            </PressScale>
          </>}
          <Link href="/privacy" asChild>
            <PressScale accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ color: c.ink3, fontSize: 12 }}>Privacy information</Text>
            </PressScale>
          </Link>
        </Animated.View>
      </View>
    </NativePage>
    </>;
  }
  return (
    <Page narrow>
      <TitleBlock
        eyebrow="A PLACE TO BELONG"
        title={titles[mode]}
        subtitle="A single account for your adoption journey and any shelter roles approved for you."
      />
      {isDemo ? (
        <Card>
          <Notice tone="attention">
            This is a temporary demo. Choose a sample persona to explore the workflows. These
            controls are never enabled in the connected app.
          </Notice>
          {(['adopter', 'staff', 'admin', 'volunteer'] as Role[]).map((role) => (
            <Button
              key={role}
              variant="secondary"
              fullWidth
              icon="person-outline"
              onPress={() => {
                demoLogin(role);
                router.replace(destination as Href);
              }}
            >
              Explore as {role}
            </Button>
          ))}
        </Card>
      ) : (
        <>
          <Card>
            {mode !== 'password' && (
              <Field
                label="Email address"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="email"
                required
                maxLength={200}
              />
            )}
            {mode !== 'reset' && (
              <Field
                label={mode === 'password' ? 'New password' : 'Password'}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                required
                hint={mode === 'signin' ? undefined : 'At least 12 characters.'}
                onSubmitEditing={() => void submit()}
              />
            )}
            {!!error && <Notice tone="error">{error}</Notice>}
            {!!message && <Notice tone="success">{message}</Notice>}
            <Button loading={busy} fullWidth onPress={() => void submit()}>
              {mode === 'signin'
                ? 'Sign in'
                : mode === 'register'
                  ? 'Create adopter account'
                  : mode === 'reset'
                    ? 'Send reset link'
                    : 'Update password'}
            </Button>
            <View style={[styles.row, { gap: space.sm }]}>
              {mode === 'signin' && (
                <Button
                  variant="ghost"
                  small
                  onPress={() => {
                    setMode('reset');
                    setError('');
                    setMessage('');
                  }}
                >
                  Forgot your password?
                </Button>
              )}
              {(mode === 'signin' || mode === 'register') && (
                <Button
                  variant="ghost"
                  small
                  onPress={() => void resend()}
                  disabled={busy || !email}
                >
                  Resend verification email
                </Button>
              )}
            </View>
          </Card>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.sm,
              flexWrap: 'wrap',
              paddingHorizontal: space.xs,
            }}
          >
            <Body style={{ fontSize: 14 }}>
              {mode === 'signin' ? 'New here?' : 'Already have an account?'}
            </Body>
            <Button
              variant="ghost"
              small
              onPress={() => {
                setMode(mode === 'signin' ? 'register' : 'signin');
                setError('');
                setMessage('');
              }}
            >
              {mode === 'signin' ? 'Create an account' : 'Sign in'}
            </Button>
          </View>
          {mode === 'register' && (
            <Body style={{ fontSize: 12, lineHeight: 19, color: c.ink2 }}>
              By registering, you agree to the shelter’s privacy practices. Volunteer, staff, and
              administrator access require separate approval.
            </Body>
          )}
          <View style={{ alignItems: 'flex-start' }}>
            <Button href="/privacy" variant="ghost" small icon="document-text-outline">
              Privacy information
            </Button>
          </View>
        </>
      )}
    </Page>
  );
}
