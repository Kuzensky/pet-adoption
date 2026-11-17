import { isDemo } from '../../lib/supabase';
import { useAuth } from './provider';

/**
 * Cache-key prefix for shelter workspace data: live or demo, the person, and
 * the active shelter. Switching any of them never reuses another workspace's
 * cached records.
 */
export function useWorkspaceKey() {
  const { user, demoDataEnabled, activeShelterId } = useAuth();
  return [demoDataEnabled || isDemo ? 'demo' : 'live', user?.id ?? null, activeShelterId ?? null] as const;
}
