import { safeLocal } from "@/lib/client/safe-storage";

/** A search that ended with the driver driving on: we ask later ("did you find a spot?"), never while they drive. */
export interface Pending { place: string; side: "l" | "r" | null; name: string; waitedS: number; at: number }
const KEY = "di.pendingOutcome";
export const MIN_AGE_MS = 3 * 60_000; // not right away
export const MAX_AGE_MS = 36 * 3_600_000; // not after a day and a half

export function savePending(p: Pending): void {
  if (!p.place) return;
  safeLocal.setItem(KEY, JSON.stringify(p));
}

/** The saved search, if it is old enough to ask about and not too old to remember. */
export function readPending(now: number): Pending | null {
  try {
    const p = JSON.parse(safeLocal.getItem(KEY) ?? "null") as Pending | null;
    if (!p || typeof p.place !== "string" || typeof p.at !== "number") return null;
    const age = now - p.at;
    if (age < MIN_AGE_MS) return null;
    if (age > MAX_AGE_MS) { clearPending(); return null; }
    return p;
  } catch {
    return null;
  }
}

export function clearPending(): void { safeLocal.removeItem(KEY); }
