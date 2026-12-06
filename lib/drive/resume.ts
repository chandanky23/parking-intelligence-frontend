import { safeLocal } from "@/lib/client/safe-storage";

/** The drive that was ended by hand before arriving, kept for a little while so it can be picked up again. */
export interface Resume { lat: number; lng: number; place: string | null; side: "l" | "r" | null; name: string; at: number }
const KEY = "di.resumeDrive";
export const RESUME_MS = 30 * 60_000;

export function saveResume(t: Omit<Resume, "at">, now = Date.now()): void {
  safeLocal.setItem(KEY, JSON.stringify({ ...t, at: now }));
}

export function readResume(now = Date.now()): Resume | null {
  try {
    const r = JSON.parse(safeLocal.getItem(KEY) ?? "null") as Resume | null;
    if (!r || !Number.isFinite(r.lat) || !Number.isFinite(r.lng) || typeof r.name !== "string" || typeof r.at !== "number") return null;
    if (now - r.at > RESUME_MS || now < r.at) { clearResume(); return null; }
    return r;
  } catch {
    return null;
  }
}

export function clearResume(): void { safeLocal.removeItem(KEY); }
