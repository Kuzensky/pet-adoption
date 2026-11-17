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

describe('destination login checks (password or Google)', () => {
  const guest = { id: 'guest-1', mergedInto: null };
  const google = (id: string, anonymous = false) => ({ access_token: 'a', refresh_token: 'r',
    user: { id, email: `${id}@example.org`, is_anonymous: anonymous } });

  it('accepts a different permanent account and keeps it for review, not started', async () => {
    const { destinationLogin } = await import('../src/modules/auth/merge-account');
    expect(destinationLogin(guest, google('google-user'), null, '')).toMatchObject({
      guestId: 'guest-1', targetId: 'google-user', email: 'google-user@example.org', started: false });
  });

  it('refuses guests, the same account, a different account mid-merge, or the wrong earlier destination', async () => {
    const { destinationLogin } = await import('../src/modules/auth/merge-account');
    expect(() => destinationLogin(guest, null, null, '')).toThrow(/different, existing/);
    expect(() => destinationLogin(guest, google('other-guest', true), null, '')).toThrow(/different, existing/);
    expect(() => destinationLogin(guest, google('guest-1'), null, '')).toThrow(/different, existing/);
    const started = { guestId: 'guest-1', targetId: 'first', email: 'f', access_token: 'a', refresh_token: 'r', started: true };
    expect(() => destinationLogin(guest, google('second'), started, '')).toThrow(/same destination/);
    expect(destinationLogin(guest, google('first'), started, '').started).toBe(true);
    expect(() => destinationLogin({ id: 'guest-1', mergedInto: 'kept' }, google('other'), null, '')).toThrow(/another account/);
  });
});
