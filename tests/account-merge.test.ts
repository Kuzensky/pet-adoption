import { describe, it, expect, vi } from 'vitest';
import { finishAccountMerge, mergeLoginFor, type MergeLogin } from '../src/modules/auth/merge-account';
describe('guest account merge session boundary', () => {
  const summary = { target_id: 'target', applications: 2, messages: 4, saved_pets: 1, duplicates_closed: 0 };
  it('keeps the guest session and retry login when the server cannot confirm success', async () => {
    const activate = vi.fn(), clear = vi.fn();
    await expect(finishAccountMerge('target', { merge: async () => { throw new Error('offline'); }, activate, clear })).rejects.toThrow('offline');
    expect(activate).not.toHaveBeenCalled(); expect(clear).not.toHaveBeenCalled();
  });
  it('does not accept a response naming another destination', async () => {
    const activate = vi.fn(), clear = vi.fn();
    await expect(finishAccountMerge('wrong', { merge: async () => summary, activate, clear })).rejects.toThrow('different account');
    expect(activate).not.toHaveBeenCalled();
  });
  it('retains recovery credentials when activating the permanent session fails', async () => {
    const clear = vi.fn();
    await expect(finishAccountMerge('target', { merge: async () => summary, activate: async () => { throw new Error('storage'); }, clear })).rejects.toThrow('storage');
    expect(clear).not.toHaveBeenCalled();
  });
  it('activates only after a successful durable merge, then clears the retry login', async () => {
    const order: string[] = [];
    await finishAccountMerge('target', { merge: async () => { order.push('merge'); return summary; },
      activate: async () => { order.push('activate'); }, clear: async () => { order.push('clear'); } });
    expect(order).toEqual(['merge','activate','clear']);
  });
  it('resumes credentials only for their original guest identity', () => {
    const pending = { guestId: 'guest', targetId: 'target' } as MergeLogin;
    expect(mergeLoginFor('guest', pending)).toBe(pending);
    expect(mergeLoginFor('other', pending)).toBeNull();
    expect(mergeLoginFor('target', pending)).toBeNull();
  });
});
