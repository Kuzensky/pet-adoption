import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/provider';
import { isDemo, requireClient } from '../../lib/supabase';
import type { Json } from '../../lib/database.types';
import { readDeviceJson, writeDeviceJson } from '../../lib/device-json';
import { consentVersion, emptyProfile, profileSchema, type ProfileDraft } from './profile';

export function usePersonalProfile() {
  const { user, demoDataEnabled } = useAuth();
  const client = useQueryClient();
  const sample = isDemo || demoDataEnabled;
  const key = ['personal-profile', sample ? 'demo' : 'live', user?.id];
  const query = useQuery({ queryKey: key, enabled: !!user, retry: 1, queryFn: async () => {
    if (sample) return readDeviceJson<ProfileDraft>(`pawlink.demo-profile.v1.${user!.id}`);
    const { data, error } = await requireClient().rpc('get_my_adopter_profile');
    if (error) throw error;
    if (!data) return null;
    const draft = data as unknown as ProfileDraft;
    return { ...emptyProfile(), ...draft, home: { ...emptyProfile().home, ...draft.home } };
  } });
  async function saveProfile(draft: ProfileDraft, complete = false) {
    if (!user) throw new Error('Start a guest session or sign in first.');
    const value = complete ? { ...profileSchema.parse(draft), consent_version: consentVersion } : draft;
    let saved: ProfileDraft;
    if (sample) {
      saved = { ...value, completed_at: complete ? new Date().toISOString() : draft.completed_at };
      await writeDeviceJson(`pawlink.demo-profile.v1.${user.id}`, saved);
    } else {
      const { data, error } = await requireClient().rpc('save_my_adopter_profile', {
        p_data: value as unknown as Json, p_complete: complete,
      });
      if (error) throw error;
      saved = data as unknown as ProfileDraft;
    }
    client.setQueryData(key, saved);
    return saved;
  }
  return { ...query, saveProfile, workspaceKey: `${sample ? 'demo' : 'live'}:${user?.id}` };
}
