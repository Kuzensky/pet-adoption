import { safeDestination } from '../onboarding/profile';
export const authRouteKey = 'pawlink.pending-auth-route.v1';
export type PendingAuthRoute = {
  kind: 'signin' | 'reset' | 'link';
  destination: string;
  userId?: string;
  createdAt: string;
};
const callbacks = new Map<string, Promise<PendingAuthRoute | null>>();
// Both native handlers must observe the same route if one clears device state.
export function routeForCallback(identity: string, read: () => Promise<PendingAuthRoute | null>) {
  let value = callbacks.get(identity);
  if (!value) {
    value = read();
    callbacks.set(identity, value);
    void value.catch(() => callbacks.delete(identity));
    if (callbacks.size > 20) callbacks.delete(callbacks.keys().next().value!);
  }
  return value;
}
export function callbackDestination(
  next: string | null | undefined,
  pending: PendingAuthRoute | null,
  recovery = false,
) {
  if (recovery || next === 'reset' || pending?.kind === 'reset') return '/auth?mode=password';
  return safeDestination(next || pending?.destination);
}
