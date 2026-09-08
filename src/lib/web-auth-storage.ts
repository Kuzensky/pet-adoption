type BrowserStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const VERIFIER_TTL_MS = 60 * 60 * 1000;

// Share only the temporary PKCE secret across tabs. Sessions stay in memory.
export function createWebAuthStorage(
  shared: () => BrowserStorage | undefined,
  legacy: () => BrowserStorage | undefined,
  now = Date.now,
) {
  const memory = new Map<string, string>();
  function readLegacy(name: string) {
    try {
      return legacy()?.getItem(name) ?? null;
    } catch {
      return null;
    }
  }
  function clearLegacy(name: string) {
    try {
      legacy()?.removeItem(name);
    } catch {
      // Browser storage may be blocked.
    }
  }
  return {
    getItem(name: string): string | null {
      if (!name.endsWith('code-verifier')) return memory.get(name) ?? null;
      try {
        const raw = shared()?.getItem(name);
        if (!raw) return readLegacy(name);
        const entry = JSON.parse(raw);
        if (
          typeof entry.value === 'string' &&
          typeof entry.expiresAt === 'number' &&
          entry.expiresAt > now()
        )
          return entry.value;
      } catch {
        // Malformed, expired, or unavailable storage must not provide a verifier.
      }
      this.removeItem(name);
      return null;
    },
    setItem(name: string, value: string) {
      if (!name.endsWith('code-verifier')) {
        memory.set(name, value);
        return;
      }
      try {
        const target = shared();
        if (!target) throw new Error('Storage unavailable');
        target.setItem(name, JSON.stringify({ value, expiresAt: now() + VERIFIER_TTL_MS }));
        clearLegacy(name);
      } catch {
        throw new Error(
          'Allow browser storage to receive a verification or password reset link, then try again.',
        );
      }
    },
    removeItem(name: string) {
      memory.delete(name);
      if (!name.endsWith('code-verifier')) return;
      try {
        shared()?.removeItem(name);
      } catch {
        // Removing unavailable storage is harmless.
      }
      clearLegacy(name);
    },
  };
}
