import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { z } from 'zod';
import { isDemo, requireClient } from '../../lib/supabase';
import { authRedirect, useAuth } from './provider';
import { Page, TitleBlock, Card, Field, Button, Notice, Body, styles } from '../../components/ui';
import { colors, space } from '../../lib/theme';
import { errorMessage } from '../pets/api';
import type { Role } from '../pets/types';

export default function AuthScreen() {
  const params = useLocalSearchParams<{ next?: string; mode?: string }>();
  const router = useRouter();
  const { demoLogin } = useAuth();
  const [mode, setMode] = useState(
    params.mode === 'password' || params.mode === 'reset' ? params.mode : 'signin',
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const destination =
    params.next?.startsWith('/') && !params.next.startsWith('//') ? params.next : '/dashboard';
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
  const titles: Record<string, string> = {
    signin: 'Welcome back, kind human.',
    register: 'Your next chapter starts here.',
    reset: 'Let’s get you back in.',
    password: 'Choose a new password.',
  };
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
