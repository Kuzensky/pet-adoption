import { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { requireClient } from '../../lib/supabase';
import { View } from 'react-native';
import { Page, Loading, Notice, Button, styles } from '../../components/ui';
import { space } from '../../lib/theme';
import { callbackErrorMessage } from './callback-error';
export default function CallbackScreen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const url = Linking.useURL();
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState('');
  const [recovery, setRecovery] = useState(false);
  useEffect(() => {
    async function finish() {
      const parsed = url ? new URL(url) : null;
      const code = params.code || parsed?.searchParams.get('code');
      const flowId = params.sb_flow_id || parsed?.searchParams.get('sb_flow_id');
      const hash = new URLSearchParams(parsed?.hash.replace(/^#/, '') || '');
      const access = hash.get('access_token');
      const refresh = hash.get('refresh_token');
      const next = params.next || parsed?.searchParams.get('next');
      const isRecovery = next === 'reset' || hash.get('type') === 'recovery';
      setRecovery(isRecovery);
      if (started.current) return;
      const linkError =
        params.error_description ||
        parsed?.searchParams.get('error_description') ||
        hash.get('error_description');
      if (linkError) {
        setError(callbackErrorMessage(new Error(linkError), isRecovery));
        return;
      }
      if (!code && !(access && refresh)) {
        setError(
          'This link has no verification code. Request a new email from the sign-in screen.',
        );
        return;
      }
      started.current = true;
      setError('');
      try {
        const client = requireClient();
        if (code) {
          const { error } = await client.auth.exchangeCodeForSession(
            code,
            flowId ? { flowId } : undefined,
          );
          if (error) throw error;
        } else if (access && refresh) {
          const { error } = await client.auth.setSession({
            access_token: access,
            refresh_token: refresh,
          });
          if (error) throw error;
        }
        router.replace(isRecovery ? '/auth?mode=password' : '/dashboard');
      } catch (e) {
        setError(callbackErrorMessage(e, isRecovery));
      }
    }
    void finish();
  }, [params.code, params.sb_flow_id, params.next, params.error_description, url]);
  return (
    <Page narrow>
      {error ? (
        <>
          <Notice tone="error">{error}</Notice>
          <View style={[styles.row, { gap: space.md }]}>
            {recovery && <Button href="/auth?mode=reset">Request a new reset link</Button>}
            <Button href="/auth" variant={recovery ? 'secondary' : 'primary'} icon="arrow-back">
              Back to sign in
            </Button>
          </View>
        </>
      ) : (
        <Loading />
      )}
    </Page>
  );
}
