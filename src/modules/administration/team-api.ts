import { requireClient } from '../../lib/supabase';

export type InvitationRole = 'staff' | 'admin';
export type CreatedInvitation = { id: string; code: string; role: InvitationRole; email: string | null; expires_at: string };
export type ShelterInvitation = {
  id: string; role: InvitationRole; email: string | null; note: string | null; created_at: string;
  expires_at: string; accepted_at: string | null; accepted_name: string | null; revoked_at: string | null;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
};
export type ShelterMember = { user_id: string; full_name: string; roles: string[] };
export type JoinedShelter = { organization_id: string; organization_name: string; role: InvitationRole };

async function call<T>(promise: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  return data as T;
}

/** Shelter team management. Every call is authorized on the server for the given shelter. */
export const teamApi = {
  members: (shelter: string) => call<ShelterMember[]>(requireClient().rpc('get_shelter_members', { p_shelter: shelter })),
  invitations: (shelter: string) =>
    call<ShelterInvitation[]>(requireClient().rpc('get_shelter_invitations', { p_shelter: shelter })),
  invite: (shelter: string, role: InvitationRole, email?: string, note?: string) =>
    call<CreatedInvitation>(requireClient().rpc('create_shelter_invitation', {
      p_shelter: shelter, p_role: role, ...(email?.trim() ? { p_email: email.trim() } : {}),
      ...(note?.trim() ? { p_note: note.trim() } : {}),
    })),
  revoke: (id: string) => call<null>(requireClient().rpc('revoke_shelter_invitation', { p_id: id })),
  accept: (code: string) => call<JoinedShelter>(requireClient().rpc('accept_shelter_invitation', { p_code: code.trim() })),
};
