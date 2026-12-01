/** First-visit splash: pure show/skip decision logic (storage is injected for tests). */
export const SPLASH_KEY = "di.splash.v1";
export const SPLASH_VISIBLE_MS = 2600;
export const SPLASH_FADE_MS = 300;

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function read(s: KV | null | undefined): boolean {
  try {
    return !!s && s.getItem(SPLASH_KEY) === "1";
  } catch {
    return false;
  }
}

function write(s: KV | null | undefined): boolean {
  try {
    if (!s) return false;
    s.setItem(SPLASH_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/** True when neither persistent nor session storage says it was already shown. */
export function shouldShow(local: KV | null | undefined, session?: KV | null): boolean {
  return !read(local) && !read(session);
}

/** Remember that the splash was shown. Returns true if at least one storage took it. */
export function markSeen(local: KV | null | undefined, session?: KV | null): boolean {
  const a = write(local);
  const b = write(session);
  return a || b;
}
