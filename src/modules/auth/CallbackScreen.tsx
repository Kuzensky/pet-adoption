import { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { ActivityIndicator, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated from 'react-native-reanimated';
import { requireClient } from '../../lib/supabase';
import { useTheme } from '../../lib/appearance';
import { NativePage, PillButton } from '../../components/NativeUI';
import { DisplayText, NativeText as Text, typeScale } from '../../components/NativeTypography';
import { rise } from '../../components/motion';
import { GlowingMark } from '../onboarding/GlowingMark';
import { callbackErrorMessage } from './callback-error';
import { completeAuthCallback } from './complete-callback';
import { readDeviceJson,writeDeviceJson } from '../../lib/device-json';
import { authRouteKey,callbackDestination,routeForCallback,type PendingAuthRoute } from './callback-route';

export default function CallbackScreen() {
  const params = useLocalSearchParams<Record<string, string>>();
  const url = Linking.useURL();
  const router = useRouter();
  const { c } = useTheme();
  const started = useRef('');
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
      const callbackKey=code||access||'';
      if (callbackKey&&started.current===callbackKey) return;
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
      started.current = callbackKey;
      setError('');
      let recoveryFlow=isRecovery;
      try {
        const client = requireClient();
        const pending=await routeForCallback(callbackKey,()=>readDeviceJson<PendingAuthRoute>(authRouteKey));
        recoveryFlow=isRecovery||pending?.kind==='reset';setRecovery(recoveryFlow);
        await completeAuthCallback(client.auth,{code,flowId,access,refresh},pending?.kind==='link'?pending.userId:undefined);
        await writeDeviceJson(authRouteKey,null);
        router.replace(callbackDestination(next,pending,recoveryFlow) as import('expo-router').Href);
      } catch (e) {
        setError(callbackErrorMessage(e, recoveryFlow));
      }
    }
    void finish();
  }, [params.code, params.sb_flow_id, params.next, params.error_description, url]);

  return <NativePage contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
    {error ? <Animated.View key="error" entering={rise(0)} style={{ gap: 14 }}>
      <View style={{ alignItems: 'center', gap: 14, marginBottom: 8 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.dangerSoft,
          alignItems: 'center', justifyContent: 'center', boxShadow: `0px 0px 24px ${c.dangerSoft}` }}>
          <Feather name="alert-triangle" size={26} color={c.danger} />
        </View>
        <DisplayText accessibilityRole="header" style={[typeScale.title, { textAlign: 'center' }]}>
          That link didn’t work
        </DisplayText>
        <Text accessibilityRole="alert" style={{ color: c.ink2, fontSize: 15, lineHeight: 22, textAlign: 'center' }}>{error}</Text>
      </View>
      {recovery && <PillButton tone="primary" label="Request a new reset link" href={{ pathname: '/auth', params: { mode: 'reset' } }} />}
      <PillButton tone={recovery ? 'secondary' : 'primary'} icon="arrow-left" label="Back to sign in" href="/auth" />
    </Animated.View> : <Animated.View key="loading" entering={rise(0)} accessible accessibilityRole="progressbar"
      accessibilityLabel="Signing you in" style={{ alignItems: 'center', gap: 18 }}>
      <View style={{ width: 240, height: 220, alignItems: 'center', justifyContent: 'center' }}>
        <GlowingMark size={88} />
      </View>
      <ActivityIndicator color={c.ink} />
      <Text style={{ color: c.ink2, fontSize: 14 }}>Signing you in…</Text>
    </Animated.View>}
  </NativePage>;
}
