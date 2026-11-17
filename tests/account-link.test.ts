import { describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';
import { completeAuthCallback } from '../src/modules/auth/complete-callback';
import {
  callbackDestination,
  routeForCallback,
  type PendingAuthRoute,
} from '../src/modules/auth/callback-route';
import {
  emailLinkVerified,
  pendingLinkFor,
  recoveryEmail,
  recoveryPassword,
  type PendingAccountLink,
} from '../src/modules/auth/account-link';
const pending: PendingAccountLink = {
  userId: 'guest',
  email: 'adopter@example.org',
  method: 'email',
  startedAt: '2026-11-17T00:00:00Z',
};
const session = (id: string, anonymous = false) =>
  ({
    access_token: `access-${id}`,
    refresh_token: `refresh-${id}`,
    user: { id, is_anonymous: anonymous },
  }) as Session;
function auth(original: Session | null, next: Session | null) {
  return {
    getSession: vi.fn(async () => ({ data: { session: original }, error: null })),
    exchangeCodeForSession: vi.fn(async () => ({
      data: { session: next, user: next?.user },
      error: null,
    })),
    setSession: vi.fn(async () => ({
      data: { session: original, user: original?.user },
      error: null,
    })),
  };
}
type CallbackAuth = Parameters<typeof completeAuthCallback>[0];
describe('guest account recovery', () => {
  it('preserves internal return destinations without expanding the hosted redirect allowlist', () => {
    const route: PendingAuthRoute = {
      kind: 'signin',
      destination: '/pets/olive/apply',
      createdAt: '2026-11-17T00:00:00Z',
    };
    expect(callbackDestination(null, route)).toBe('/pets/olive/apply');
    expect(callbackDestination(null, { ...route, kind: 'reset' })).toBe('/auth?mode=password');
    expect(callbackDestination('https://untrusted.example', route)).toBe('/');
    expect(
      callbackDestination(null, { ...route, kind: 'link', destination: '/save-account' }),
    ).toBe('/save-account');
  });
  it('keeps the same return route for duplicate callbacks after device state is cleared', async () => {
    const route: PendingAuthRoute = {
      kind: 'signin',
      destination: '/pets/olive',
      createdAt: '2026-11-17T00:00:00Z',
    };
    const read = vi.fn(async () => route as PendingAuthRoute | null);
    expect(await routeForCallback('return-route-code', read)).toBe(route);
    read.mockResolvedValue(null);
    expect(await routeForCallback('return-route-code', read)).toBe(route);
    expect(read).toHaveBeenCalledTimes(1);
    expect(await routeForCallback('different-return-code', read)).toBeNull();
  });
  it('accepts email verification only for the same identity and requested email', () => {
    const user = {
      id: 'guest',
      email: 'adopter@example.org',
      email_confirmed_at: '2026-11-17T00:00:00Z',
      is_anonymous: false,
    };
    expect(emailLinkVerified(user, pending)).toBe(true);
    expect(emailLinkVerified({ ...user, id: 'someone-else' }, pending)).toBe(false);
    expect(emailLinkVerified({ ...user, email: 'different@example.org' }, pending)).toBe(false);
    expect(emailLinkVerified({ ...user, is_anonymous: true }, pending)).toBe(false);
    expect(emailLinkVerified({ ...user, email_confirmed_at: undefined }, pending)).toBe(false);
  });
  it('does not load another user’s unfinished linking request', () => {
    expect(pendingLinkFor('different-user', pending)).toBeNull();
    expect(pendingLinkFor('guest', pending)).toBe(pending);
  });
  it('requires a recovery password of at least twelve characters and normalizes email', () => {
    expect(recoveryEmail('  Adopter@Example.org ')).toBe('adopter@example.org');
    expect(() => recoveryPassword('short')).toThrow();
    expect(recoveryPassword('a sufficiently long password')).toBeTruthy();
  });
  it('exchanges a callback once when browser and deep-link handlers receive the same code', async () => {
    const client = auth(session('guest', true), session('guest'));
    const results = await Promise.all([
      completeAuthCallback(client as unknown as CallbackAuth, { code: 'one-code' }, 'guest'),
      completeAuthCallback(client as unknown as CallbackAuth, { code: 'one-code' }, 'guest'),
    ]);
    expect(results.map((result) => result?.user.id)).toEqual(['guest', 'guest']);
    expect(client.exchangeCodeForSession).toHaveBeenCalledTimes(1);
  });
  it('keeps an unrequested login callback from replacing the guest session', async () => {
    const original = session('guest', true),
      client = auth(original, session('another-account'));
    await expect(
      completeAuthCallback(client as unknown as CallbackAuth, { code: 'wrong-code' }),
    ).rejects.toThrow(/guest session was kept/);
    expect(client.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(client.setSession).not.toHaveBeenCalled();
  });
  it('restores a guest if an explicitly requested identity link returns the wrong identity', async () => {
    const original = session('guest', true),
      client = auth(original, session('another-account'));
    await expect(
      completeAuthCallback(client as unknown as CallbackAuth, { code: 'wrong-link' }, 'guest'),
    ).rejects.toThrow(/guest session was kept/);
    expect(client.setSession).toHaveBeenCalledWith(original);
  });
  it('allows a normal signed-out account callback and carries its flow identifier', async () => {
    const client = auth(null, session('registered-account'));
    expect(
      (
        await completeAuthCallback(client as unknown as CallbackAuth, {
          code: 'normal-code',
          flowId: 'flow',
        })
      )?.user.id,
    ).toBe('registered-account');
    expect(client.exchangeCodeForSession).toHaveBeenCalledWith('normal-code', { flowId: 'flow' });
  });
  it('does not change a session for an incomplete link', async () => {
    const client = auth(session('guest', true), null);
    await expect(completeAuthCallback(client as unknown as CallbackAuth, {})).rejects.toThrow(
      /no verification code/,
    );
    expect(client.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(client.setSession).not.toHaveBeenCalled();
  });
});
