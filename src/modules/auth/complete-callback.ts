import type { Session, SupabaseClient } from '@supabase/supabase-js';
type CallbackAuth = Pick<
  SupabaseClient['auth'],
  'getSession' | 'setSession' | 'exchangeCodeForSession'
>;
export type CallbackCredentials = {
  code?: string | null;
  flowId?: string | null;
  access?: string | null;
  refresh?: string | null;
};
const active = new WeakMap<object, Map<string, Promise<Session | null>>>();

/** Expo's browser result and deep-link listener may receive the same URL. */
export async function completeAuthCallback(
  auth: CallbackAuth,
  input: CallbackCredentials,
  expectedUserId?: string,
) {
  const identity = input.code ?? input.access;
  if (!identity || (!input.code && !input.refresh))
    throw new Error('This link has no verification code. Request a new link.');
  let cache = active.get(auth);
  if (!cache) {
    cache = new Map();
    active.set(auth, cache);
  }
  let operation = cache.get(identity);
  if (!operation) {
    operation = (async () => {
      const original = (await auth.getSession()).data.session;
      if (original?.user.is_anonymous && !expectedUserId)
        throw new Error(
          'Use Save my account before opening another login. Your guest session was kept.',
        );
      const expected =
        expectedUserId ?? (original?.user.is_anonymous ? original.user.id : undefined);
      const result = input.code
        ? await auth.exchangeCodeForSession(
            input.code,
            input.flowId ? { flowId: input.flowId } : undefined,
          )
        : await auth.setSession({ access_token: input.access!, refresh_token: input.refresh! });
      if (result.error) throw result.error;
      const session = result.data.session;
      if (expected && session?.user.id !== expected) {
        if (original?.user.id === expected) {
          const restored = await auth.setSession(original);
          if (restored.error) throw restored.error;
        }
        throw new Error('That login belongs to a different account. Your guest session was kept.');
      }
      return session;
    })();
    cache.set(identity, operation);
    void operation.catch(() => cache!.delete(identity));
    if (cache.size > 20) cache.delete(cache.keys().next().value!);
  }
  const session = await operation;
  if (expectedUserId && session?.user.id !== expectedUserId)
    throw new Error('That login belongs to a different account.');
  return session;
}
