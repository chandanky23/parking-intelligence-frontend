/**
 * localStorage / sessionStorage that never throws. Some browsers (private modes, blocked site data, sandboxed frames)
 * throw when `window.localStorage` is merely accessed, not only on setItem. Every call is guarded and falls back to
 * an in-memory map for the rest of the visit, so the app keeps working (it just forgets on reload).
 */
export interface SafeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

export function safeStorage(pick: () => Storage): SafeStorage {
  const mem = new Map<string, string>();
  const real = (): Storage | null => {
    try { return pick(); } catch { return null; }
  };
  return {
    getItem(key) {
      try { const s = real(); if (s) return s.getItem(key); } catch {}
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
      try { real()?.setItem(key, value); } catch {}
    },
    removeItem(key) {
      mem.delete(key);
      try { real()?.removeItem(key); } catch {}
    },
    clear() {
      mem.clear();
      try { real()?.clear(); } catch {}
    },
  };
}

export const safeLocal = safeStorage(() => window.localStorage);
export const safeSession = safeStorage(() => window.sessionStorage);
