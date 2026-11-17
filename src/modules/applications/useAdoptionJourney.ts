import { useCallback, useMemo } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { isDemo, supabase } from '../../lib/supabase';
import { journeyApi } from './journey-api';
import type { JourneyScope } from './journey-types';

export function useJourneyScope() {
  const { user, demoDataEnabled, activeShelterId } = useAuth();
  return useMemo<JourneyScope>(
    () => ({
      userId: user?.id ?? '',
      name: user?.name ?? '',
      demo: isDemo || demoDataEnabled,
      staff: !!(isDemo || demoDataEnabled
        ? user?.roles.some((r) => r === 'staff' || r === 'admin')
        : user?.memberships.some((m) => m.role === 'staff' || m.role === 'admin')),
      shelterId: activeShelterId,
    }),
    [
      user?.id,
      user?.name,
      user?.roles.join(','),
      user?.memberships,
      demoDataEnabled,
      activeShelterId,
    ],
  );
}
export function useAdoptionJourney(id: string) {
  const scope = useJourneyScope();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ['adoption-journey', scope.demo ? 'demo' : 'live', scope.userId, scope.shelterId, id],
    enabled: !!scope.userId && !!id,
    queryFn: () => journeyApi.get(scope, id),
  });
  useFocusEffect(
    useCallback(() => {
      let active = true;
      const refresh = () => {
        if (active && scope.userId) void query.refetch();
      };
      refresh();
      const subscription = AppState.addEventListener('change', (value) => {
        if (value === 'active') refresh();
      });
      if (scope.demo || !supabase || !scope.userId)
        return () => {
          active = false;
          subscription.remove();
        };
      const channel = supabase
        .channel(`journey-${scope.userId}-${id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'adoption_appointments',
            filter: `application_id=eq.${id}`,
          },
          refresh,
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'adoption_follow_ups',
            filter: `application_id=eq.${id}`,
          },
          refresh,
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'adoption_applications',
            filter: `id=eq.${id}`,
          },
          refresh,
        );
      void supabase.auth
        .getSession()
        .then(async ({ data, error }) => {
          if (!active || error || data.session?.user.id !== scope.userId) return;
          await supabase!.realtime.setAuth(data.session.access_token);
          if (active)
            channel.subscribe((status) => {
              if (status === 'SUBSCRIBED') refresh();
            });
        })
        .catch(() => {});
      return () => {
        active = false;
        subscription.remove();
        void supabase!.removeChannel(channel);
      };
    }, [scope.demo, scope.userId, scope.shelterId, id]),
  );
  async function command(name: string, args: Record<string, unknown>) {
    const result = await journeyApi.command(scope, id, name, args);
    await Promise.all([
      client.invalidateQueries({ queryKey: ['adoption-journey'] }),
      client.invalidateQueries({ queryKey: ['adoption-tasks'] }),
      client.invalidateQueries({ queryKey: ['applications'] }),
      client.invalidateQueries({ queryKey: ['notifications'] }),
      client.invalidateQueries({ queryKey: ['chat'] }),
      client.invalidateQueries({ queryKey: ['pets'] }),
    ]);
    return result;
  }
  return { ...query, scope, command };
}
export function useAdoptionTasks(staffView = false) {
  const scope = useJourneyScope();
  const shelter = staffView ? (scope.shelterId ?? undefined) : undefined;
  const query = useQuery({
    queryKey: [
      'adoption-tasks',
      scope.demo ? 'demo' : 'live',
      scope.userId,
      staffView ? shelter : 'personal',
    ],
    enabled: !!scope.userId && (!staffView || !!shelter),
    queryFn: () => journeyApi.tasks(scope, shelter),
  });
  useFocusEffect(
    useCallback(() => {
      if (scope.userId && (!staffView || shelter)) void query.refetch();
    }, [scope.userId, scope.demo, shelter, staffView]),
  );
  return query;
}
