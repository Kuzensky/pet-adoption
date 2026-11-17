import type { User } from '@supabase/supabase-js';
import { z } from 'zod';
export type PendingAccountLink = {
  userId: string;
  email: string;
  method: 'email' | 'google';
  startedAt: string;
};
export const accountLinkKey = 'pawlink.pending-account-link.v1';
export const recoveryEmail = (email: string) =>
  z.email('Enter a valid email address.').parse(email.trim()).toLowerCase();
export const recoveryPassword = (password: string) =>
  z.string().min(12, 'Use at least 12 characters for your password.').max(128).parse(password);
export function pendingLinkFor(userId: string, pending: PendingAccountLink | null) {
  return pending?.userId === userId ? pending : null;
}
export function emailLinkVerified(
  user: Pick<User, 'id' | 'email' | 'email_confirmed_at' | 'is_anonymous'>,
  pending: PendingAccountLink,
) {
  return (
    user.id === pending.userId &&
    pending.method === 'email' &&
    user.is_anonymous !== true &&
    !!user.email_confirmed_at &&
    user.email?.toLowerCase() === pending.email.toLowerCase()
  );
}
