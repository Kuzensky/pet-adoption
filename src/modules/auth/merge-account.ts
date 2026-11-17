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
