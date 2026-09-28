import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, TextInput, View } from 'react-native';
import { Link, Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import { isDemo, oauthProviderEnabled, requireClient } from '../../lib/supabase';
import { authRedirect, useAuth } from './provider';
import { Page, TitleBlock, Card, Field, Button, Notice, Body, Icon, styles } from '../../components/ui';
import { colors, space } from '../../lib/theme';
import { errorMessage } from '../pets/api';
import type { Role } from '../pets/types';
import { NativePage, nativeColors } from '../../components/NativeUI';
import { NativeText } from '../../components/NativeTypography';
import { PawLinkMark } from '../../components/PawLinkMark';

WebBrowser.maybeCompleteAuthSession();

function GoogleLogo({ size = 20 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 18 18" accessibilityLabel="Google">
    <Path fill="#4285F4" d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844c-.209 1.125-.843 2.078-1.797 2.717v2.258h2.909C16.656 14.255 17.64 11.383 17.64 9.205Z" />
    <Path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.909-2.258c-.805.54-1.835.859-3.047.859-2.344 0-4.329-1.585-5.037-3.71H.956v2.333C2.437 15.983 5.482 18 9 18Z" />
    <Path fill="#FBBC05" d="M3.963 10.711A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.281-1.711V4.956H.956A9 9 0 0 0 0 9c0 1.452.348 2.827.956 4.044l3.007-2.333Z" />
    <Path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.442 1.345l2.581-2.581C13.464.892 11.426 0 9 0 5.482 0 2.437 2.017.956 4.956l3.007 2.333C4.671 5.164 6.656 3.58 9 3.58Z" />
  </Svg>;
}

function NativeAuthField({
  icon,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  onToggleSecure,
  ...props
}: React.ComponentProps<typeof TextInput> & {
  icon: React.ComponentProps<typeof Icon>['name'];
  onToggleSecure?: () => void;
}) {
  return <View style={{ minHeight: 54, borderWidth: 1, borderColor: nativeColors.separator, borderRadius: 27,
    backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 17, gap: 11 }}>
    <Icon name={icon} size={19} color={nativeColors.secondary} />
    <TextInput {...props} value={value} onChangeText={onChangeText} placeholder={placeholder}
      placeholderTextColor="#7A8490" secureTextEntry={secureTextEntry}
      style={{ flex: 1, minHeight: 50, color: '#111111', fontSize: 15, paddingVertical: 0 }} />
    {!!onToggleSecure && <Pressable accessibilityRole="button"
      accessibilityLabel={secureTextEntry ? 'Show password' : 'Hide password'} onPress={onToggleSecure}
      hitSlop={10} style={{ width: 32, height: 40, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={secureTextEntry ? 'eye-off-outline' : 'eye-outline'} size={19} color={nativeColors.secondary} />
    </Pressable>}
  </View>;
}

export default function AuthScreen() {
  const params = useLocalSearchParams<{ next?: string; mode?: string; welcome?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { demoLogin } = useAuth();
  const [mode, setMode] = useState(
    params.mode === 'password' || params.mode === 'reset' ? params.mode : 'signin',
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const destination =
    params.next?.startsWith('/') && !params.next.startsWith('//') ? params.next : Platform.OS === 'web' ? '/dashboard' : '/';
  async function submit() {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (mode !== 'password') z.email('Enter a valid email address.').parse(email.trim());
      if (mode === 'register' || mode === 'password')
        z.string().min(12, 'Use at least 12 characters for your password.').parse(password);
      const client = requireClient();
      if (mode === 'register') {
        if (!name.trim()) throw new Error('Please enter your name.');
        const { error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo: authRedirect() },
        });
        if (error) throw error;
        setMessage('Check your email to verify your account, then return here to sign in.');
      } else if (mode === 'reset') {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${authRedirect()}?next=reset`,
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
  async function socialSignIn(provider: 'google' | 'apple') {
    setError('');
    setMessage('');
    setSocialBusy(provider);
    try {
      if (!(await oauthProviderEnabled(provider))) {
        const name = provider === 'google' ? 'Google' : 'Apple';
        throw new Error(`${name} sign-in is not enabled for this project yet. Please use email and password.`);
      }
      const redirectTo = authRedirect();
      const client = requireClient();
      const { data, error } = await client.auth.signInWithOAuth({
        provider,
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
      const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
      router.replace(destination as Href);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSocialBusy(null);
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
    const showSocial = !isDemo && (mode === 'signin' || mode === 'register');
    return <>
    <Stack.Screen options={{ headerShown: false }} />
    <NativePage contentContainerStyle={{ paddingTop: Math.max(insets.top + 20, 54), paddingBottom: 42, gap: 0 }}>
      <View style={{ width: '100%', maxWidth: 390, alignSelf: 'center', gap: 17 }}>
        <View style={{ alignItems: 'center', gap: 8, marginBottom: 5 }}>
          <PawLinkMark size={74} />
          <NativeText style={{ color: nativeColors.blue, fontSize: 10, fontWeight: '800', letterSpacing: 2 }}>
            PAWLINK
          </NativeText>
          <NativeText accessibilityRole="header" style={{ color: nativeColors.blue, fontSize: 29, lineHeight: 35,
            fontWeight: '800', textAlign: 'center', letterSpacing: -0.5 }}>{heading}</NativeText>
          {mode !== 'signin' && <NativeText style={{ color: nativeColors.secondary, fontSize: 13, lineHeight: 19,
            textAlign: 'center', maxWidth: 310 }}>{titles[mode]}</NativeText>}
        </View>

        {isDemo ? <View style={{ gap: 11 }}>
          <View style={{ borderRadius: 18, backgroundColor: '#FFF7D4', paddingHorizontal: 16, paddingVertical: 13 }}>
            <NativeText style={{ color: '#5E531A', fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
              Choose a sample role to explore the PawLink demo.
            </NativeText>
          </View>
          {(['adopter', 'staff', 'admin', 'volunteer'] as Role[]).map(role => <Pressable key={role}
            accessibilityRole="button" onPress={() => { demoLogin(role); router.replace(destination as Href); }}
            style={{ minHeight: 54, borderWidth: 1, borderColor: nativeColors.separator, borderRadius: 27,
              justifyContent: 'center', alignItems: 'center', backgroundColor: nativeColors.softBlue }}>
            <NativeText style={{ color: nativeColors.blue, fontSize: 15, fontWeight: '700', textTransform: 'capitalize' }}>
              Explore as {role}
            </NativeText>
          </Pressable>)}
        </View> : <View style={{ gap: 13 }}>
          {mode === 'register' && <NativeAuthField icon="person-outline" placeholder="Full name" value={name}
            onChangeText={setName} autoComplete="name" maxLength={100} />}
          {mode !== 'password' && <NativeAuthField icon="mail-outline" placeholder="Email" value={email}
            onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
            autoComplete="email" maxLength={200} />}
          {mode !== 'reset' && <NativeAuthField icon="lock-closed-outline"
            placeholder={mode === 'password' ? 'New password' : 'Password'} value={password}
            onChangeText={setPassword} secureTextEntry={!passwordVisible} autoCapitalize="none"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            onToggleSecure={() => setPasswordVisible(current => !current)} onSubmitEditing={() => void submit()} />}
          {mode !== 'signin' && mode !== 'reset' && <NativeText style={{ color: nativeColors.secondary,
            fontSize: 12, marginLeft: 17 }}>Use at least 12 characters.</NativeText>}
          {mode === 'signin' && <Pressable accessibilityRole="button"
            onPress={() => { setMode('reset'); setError(''); setMessage(''); }}
            style={{ alignSelf: 'center', minHeight: 34, justifyContent: 'center', paddingHorizontal: 4 }}>
            <NativeText style={{ color: nativeColors.blue, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' }}>
              Forgot password?
            </NativeText>
          </Pressable>}
          {!!error && <NativeText accessibilityRole="alert" style={{ color: nativeColors.red, fontSize: 13,
            lineHeight: 19, textAlign: 'center' }}>{error}</NativeText>}
          {!!message && <NativeText accessibilityRole="alert" style={{ color: '#2F7D5C', fontSize: 13,
            lineHeight: 19, textAlign: 'center' }}>{message}</NativeText>}
          <Pressable accessibilityRole="button" disabled={busy || !!socialBusy} onPress={() => void submit()}
            style={{ minHeight: 54, borderRadius: 27, backgroundColor: nativeColors.blue, alignItems: 'center',
              justifyContent: 'center', opacity: busy || socialBusy ? 0.6 : 1 }}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> :
              <NativeText style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>{action}</NativeText>}
          </Pressable>
        </View>}

        {showSocial && <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ height: 1, flex: 1, backgroundColor: nativeColors.separator }} />
            <NativeText style={{ color: nativeColors.secondary, fontSize: 13 }}>or</NativeText>
            <View style={{ height: 1, flex: 1, backgroundColor: nativeColors.separator }} />
          </View>
          <View style={{ gap: 11 }}>
            <Pressable accessibilityRole="button" disabled={!!socialBusy || busy}
              onPress={() => void socialSignIn('google')}
              style={{ minHeight: 54, borderRadius: 27, backgroundColor: '#FFFFFF', borderWidth: 1,
                borderColor: nativeColors.separator, flexDirection: 'row',
                alignItems: 'center', justifyContent: 'center', gap: 10, opacity: socialBusy === 'google' ? 0.65 : 1 }}>
              {socialBusy === 'google' ? <ActivityIndicator color={nativeColors.blue} /> : <GoogleLogo />}
              <NativeText style={{ color: '#111111', fontSize: 14, fontWeight: '700' }}>Continue with Google</NativeText>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={!!socialBusy || busy}
              onPress={() => void socialSignIn('apple')}
              style={{ minHeight: 54, borderRadius: 27, backgroundColor: '#000000', flexDirection: 'row',
                alignItems: 'center', justifyContent: 'center', gap: 10, opacity: socialBusy === 'apple' ? 0.65 : 1 }}>
              {socialBusy === 'apple' ? <ActivityIndicator color="#FFFFFF" /> : <Icon name="logo-apple" size={21} color="#FFFFFF" />}
              <NativeText style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>Continue with Apple</NativeText>
            </Pressable>
          </View>
        </>}

        {mode === 'signin' && <Pressable accessibilityRole="button" onPress={() => router.replace('/')}
          style={{ minHeight: 54, borderRadius: 27, backgroundColor: nativeColors.softBlue, flexDirection: 'row',
            alignItems: 'center', justifyContent: 'center', gap: 9 }}>
          <Icon name="person-circle-outline" size={21} color={nativeColors.blue} />
          <NativeText style={{ color: nativeColors.blue, fontSize: 14, fontWeight: '700' }}>Continue as guest</NativeText>
        </Pressable>}

        {!isDemo && <>
          {(mode === 'signin' || mode === 'register') && !!message && !!email && <Pressable accessibilityRole="button"
            disabled={busy} onPress={() => void resend()} style={{ alignSelf: 'center', minHeight: 36, justifyContent: 'center' }}>
            <NativeText style={{ color: nativeColors.blue, fontSize: 13, fontWeight: '700' }}>Resend verification email</NativeText>
          </Pressable>}
          <Pressable accessibilityRole="button"
            onPress={() => { setMode(mode === 'signin' ? 'register' : 'signin'); setError(''); setMessage(''); }}
            style={{ alignSelf: 'center', minHeight: 40, justifyContent: 'center' }}>
            <NativeText style={{ color: nativeColors.secondary, fontSize: 13 }}>
              {mode === 'signin' ? 'Need an account? ' : 'Already have an account? '}
              <NativeText style={{ color: nativeColors.blue, fontWeight: '800' }}>{mode === 'signin' ? 'Sign up' : 'Log in'}</NativeText>
            </NativeText>
          </Pressable>
        </>}
        <Link href="/privacy" style={{ alignSelf: 'center', color: nativeColors.secondary, fontSize: 12 }}>
          Privacy information
        </Link>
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
            {mode === 'register' && (
              <Field
                label="Full name"
                value={name}
                onChangeText={setName}
                autoComplete="name"
                required
                maxLength={100}
              />
            )}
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
            <Body style={{ fontSize: 12, lineHeight: 19, color: colors.muted }}>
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
