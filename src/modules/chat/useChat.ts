import { useCallback, useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { isDemo, supabase } from '../../lib/supabase';
import { useAuth } from '../auth/provider';
import type { ChatScope } from './types';

export function useChatScope(staff: boolean) {
  const { user, demoDataEnabled } = useAuth();
  const scope = useMemo<ChatScope>(() => ({ userId: user?.id ?? '', name: user?.name ?? '',
    demo: isDemo || demoDataEnabled, staff }), [user?.id,user?.name,demoDataEnabled,staff]);
  const key = ['chat',scope.demo ? 'demo' : 'live',scope.userId,staff ? 'shelter' : 'customer'];
  return { scope, key };
}

/** Reconcile durable state on focus/reconnect; sockets accelerate updates. */
export function useChatRealtime(scope: ChatScope, conversationId?: string) {
  const client = useQueryClient();
  useFocusEffect(useCallback(() => {
    const refresh = () => { void client.invalidateQueries({ queryKey:['chat'] }); };
    refresh();
    const state = AppState.addEventListener('change', value => { if(value==='active') refresh(); });
    if (scope.demo || !supabase || !scope.userId) return () => state.remove();
    let active=true;
    const channel = supabase.channel(`chat-${scope.userId}-${conversationId ?? 'inbox'}-${scope.staff}`)
      .on('postgres_changes', { event:'*',schema:'public',table:'conversations',
        ...(conversationId ? { filter:`id=eq.${conversationId}` } : {}) }, refresh);
    if (conversationId) channel
      .on('postgres_changes', { event:'INSERT',schema:'public',table:'messages',filter:`conversation_id=eq.${conversationId}` }, refresh)
      .on('postgres_changes', { event:'*',schema:'public',table:'conversation_reads',filter:`conversation_id=eq.${conversationId}` }, refresh);
    // Await the current identity's token before joining. A focus event can race
    // the SDK's asynchronous auth-event propagation after a guest signs in.
    void supabase.auth.getSession().then(async ({data,error})=>{
      if(error || !active || data.session?.user.id!==scope.userId)return;
      await supabase!.realtime.setAuth(data.session.access_token);
      if(active)channel.subscribe(status=>{if(status==='SUBSCRIBED')refresh();});
    }).catch(()=>{if(active)refresh();});
    return () => { active=false; state.remove(); void supabase!.removeChannel(channel); };
  }, [scope.demo,scope.userId,scope.staff,conversationId,client]));
}

/**
 * When the server refuses a shelter view (code 42501, e.g. after an
 * administrator removed this person's staff role), reload the account's
 * memberships once so stale shelter controls disappear without a restart.
 */
export function useAccessRefresh(error: unknown, staff: boolean) {
  const { refresh } = useAuth();
  const handled = useRef<unknown>(null);
  useEffect(() => {
    const code = (error as { code?: string } | null)?.code;
    if (!staff || code !== '42501' || handled.current === error) return;
    handled.current = error;
    void refresh().catch(() => {});
  }, [error, staff, refresh]);
}
