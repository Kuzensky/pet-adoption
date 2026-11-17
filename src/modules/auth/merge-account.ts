export const accountMergeKey = 'pawlink.pending-account-merge.v1';
export type MergeLogin = {
  guestId: string;
  targetId: string;
  email: string;
  access_token: string;
  refresh_token: string;
  started: boolean;
};
export type MergeSummary = {
  applications: number; messages: number; saved_pets: number; duplicates_closed: number;
  target_id: string;
};
export function mergeLoginFor(userId: string, value: MergeLogin | null) {
  return value && value.guestId === userId && value.targetId !== userId ? value : null;
}

/** Session replacement is deliberately the final step, after durable server success. */
export async function finishAccountMerge(
  expectedTarget: string,
  operations: {
    merge: () => Promise<MergeSummary>;
    activate: () => Promise<void>;
    clear: () => Promise<void>;
  },
) {
  const summary = await operations.merge();
  if (summary.target_id !== expectedTarget)
    throw new Error('The merge returned a different account. Your guest session was kept.');
  await operations.activate();
  await operations.clear();
  return summary;
}

type DestinationUser = { id: string; mergedInto?: string | null };
type DestinationSession = { access_token: string; refresh_token: string;
  user: { id: string; email?: string | null; is_anonymous?: boolean } };
/**
 * Validates a destination login (password or Google) before any merge, and
 * returns what to keep for review. Throws, leaving the guest session alone, when
 * the login is a guest, the same account, or not the account a started merge
 * or earlier merge requires.
 */
export function destinationLogin(guest: DestinationUser, session: DestinationSession | null,
  pending: MergeLogin | null, fallbackEmail: string): MergeLogin {
  if (!session || session.user.is_anonymous || session.user.id === guest.id)
    throw new Error('Sign in to a different, existing account.');
  if (pending?.started && session.user.id !== pending.targetId)
    throw new Error('Sign in to the same destination account to resume this merge.');
  if (guest.mergedInto && session.user.id !== guest.mergedInto)
    throw new Error('Your records were saved to another account. Sign in to that account.');
  return { guestId: guest.id, targetId: session.user.id, email: session.user.email ?? fallbackEmail,
    access_token: session.access_token, refresh_token: session.refresh_token, started: pending?.started ?? false };
}
