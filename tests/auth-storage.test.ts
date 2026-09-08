import { describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { createWebAuthStorage, VERIFIER_TTL_MS } from '../src/lib/web-auth-storage';
import { callbackErrorMessage } from '../src/modules/auth/callback-error';

function browserStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}
const verifier = 'sb-project-auth-token-code-verifier';
describe('browser authentication storage', () => {
  it.each([false, true])(
    'completes the SDK exchange in another tab (flow IDs: %s)',
    async (useFlowIds) => {
      const local = browserStorage();
      let redirect = '';
      let exchangedVerifier = '';
      const user = { id: 'test-user', aud: 'authenticated', email: 'test@example.org' };
      const fetchMock: typeof fetch = async (input, init) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith('/signup')) {
          redirect = url.searchParams.get('redirect_to') ?? '';
          return new Response(JSON.stringify(user), { status: 200 });
        }
        if (url.pathname.endsWith('/token')) {
          exchangedVerifier = JSON.parse(String(init?.body)).code_verifier;
          return new Response(
            JSON.stringify({
              access_token: 'test-access',
              refresh_token: 'test-refresh',
              expires_in: 900,
              token_type: 'bearer',
              user,
            }),
            { status: 200 },
          );
        }
        throw new Error(`Unexpected auth request: ${url.pathname}`);
      };
      function tab() {
        return createClient('https://example.supabase.co', 'test-publishable', {
          global: { fetch: fetchMock },
          auth: {
            experimental: { appendPkceFlowIdToRedirects: useFlowIds },
            storage: createWebAuthStorage(
              () => local,
              () => browserStorage(),
            ),
            flowType: 'pkce',
            detectSessionInUrl: false,
            autoRefreshToken: false,
          },
        });
      }
      const first = tab();
      const signup = await first.auth.signUp({
        email: 'test@example.org',
        password: 'a-test-password',
        options: { emailRedirectTo: 'https://example.org/auth/callback' },
      });
      expect(signup.error).toBeNull();
      const flowId = new URL(redirect).searchParams.get('sb_flow_id');
      expect(!!flowId).toBe(useFlowIds);
      const callback = tab();
      const result = await callback.auth.exchangeCodeForSession(
        'email-code',
        flowId ? { flowId } : undefined,
      );
      expect(result.error).toBeNull();
      expect(result.data.session?.access_token).toBe('test-access');
      expect(exchangedVerifier.length).toBeGreaterThan(20);
      expect(
        local.getItem(
          flowId
            ? `sb-example-auth-token-flow-${flowId}-code-verifier`
            : verifier.replace('project', 'example'),
        ),
      ).toBeNull();
      expect(local.getItem('sb-example-auth-token')).toBeNull();
    },
  );
  it('allows an email callback in a new tab to read and consume the verifier', () => {
    const local = browserStorage();
    const first = createWebAuthStorage(
      () => local,
      () => browserStorage(),
    );
    const callback = createWebAuthStorage(
      () => local,
      () => browserStorage(),
    );
    first.setItem(verifier, 'secret');
    expect(callback.getItem(verifier)).toBe('secret');
    callback.removeItem(verifier);
    expect(first.getItem(verifier)).toBeNull();
  });
  it('never persists sessions in browser storage or shares them between tabs', () => {
    const local = browserStorage();
    const session = browserStorage();
    const first = createWebAuthStorage(
      () => local,
      () => session,
    );
    first.setItem('sb-project-auth-token', 'private-session');
    expect(first.getItem('sb-project-auth-token')).toBe('private-session');
    expect(local.getItem('sb-project-auth-token')).toBeNull();
    expect(session.getItem('sb-project-auth-token')).toBeNull();
    expect(
      createWebAuthStorage(
        () => local,
        () => session,
      ).getItem('sb-project-auth-token'),
    ).toBeNull();
  });
  it('expires temporary verifiers after an hour', () => {
    const local = browserStorage();
    let time = 1000;
    const storage = createWebAuthStorage(
      () => local,
      () => undefined,
      () => time,
    );
    storage.setItem(verifier, 'secret');
    time += VERIFIER_TTL_MS;
    expect(storage.getItem(verifier)).toBeNull();
    expect(local.getItem(verifier)).toBeNull();
  });
  it('supports an existing same-tab verifier and clears it when a new flow starts', () => {
    const local = browserStorage();
    const legacy = browserStorage();
    legacy.setItem(verifier, 'old');
    const storage = createWebAuthStorage(
      () => local,
      () => legacy,
    );
    expect(storage.getItem(verifier)).toBe('old');
    storage.setItem(verifier, 'new');
    expect(legacy.getItem(verifier)).toBeNull();
    expect(storage.getItem(verifier)).toBe('new');
  });
  it('does not fall back to a stale legacy verifier when shared storage expires', () => {
    const local = browserStorage();
    const legacy = browserStorage();
    local.setItem(verifier, JSON.stringify({ value: 'new', expiresAt: 0 }));
    legacy.setItem(verifier, 'old');
    expect(
      createWebAuthStorage(
        () => local,
        () => legacy,
      ).getItem(verifier),
    ).toBeNull();
    expect(legacy.getItem(verifier)).toBeNull();
  });
  it('handles corrupt or disabled browser storage without losing in-memory sessions', () => {
    const local = browserStorage();
    local.setItem(verifier, 'bad-json');
    expect(
      createWebAuthStorage(
        () => local,
        () => undefined,
      ).getItem(verifier),
    ).toBeNull();
    const blocked = createWebAuthStorage(
      () => {
        throw new Error('SecurityError');
      },
      () => undefined,
    );
    expect(blocked.getItem(verifier)).toBeNull();
    expect(() => blocked.setItem(verifier, 'secret')).toThrow('Allow browser storage');
    blocked.setItem('session', 'value');
    expect(blocked.getItem('session')).toBe('value');
  });
});
describe('authentication callback recovery', () => {
  const missing = Object.assign(new Error('PKCE code verifier not found in storage'), {
    code: 'pkce_code_verifier_not_found',
  });
  it('offers password sign-in without claiming verification succeeded', () => {
    expect(callbackErrorMessage(missing, false)).toContain('may already be verified');
    expect(callbackErrorMessage(missing, false)).not.toContain('@supabase/ssr');
  });
  it('directs password recovery to request a new reset link', () => {
    expect(callbackErrorMessage(missing, true)).toContain('Request a new password reset link');
  });
  it('explains expired links', () => {
    expect(
      callbackErrorMessage(new Error('Email link is invalid or has expired'), false),
    ).toContain('newest link');
  });
});
