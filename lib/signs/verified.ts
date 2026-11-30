import type { SignReading } from "@/lib/rules/types";

/**
 * Sign numbers whose existence and meaning were checked against the official StVO annexes
 * (gesetze-im-internet.de, Anlage 2 = Vorschriftzeichen, Anlage 3 = Richtzeichen; checked 2026-11-30).
 * Supplementary panels (Zusatzzeichen, VzKat 1000-1060) are NOT listed: secondary sources disagree on their numbers,
 * so we never display a number for them until it is verified against the official BASt catalogue.
 */
export const VERIFIED_CODES: ReadonlySet<string> = new Set([
  "224", "229", "230", "283", "286", "290.1", "290.2", "293", "299", "314", "314.1", "314.2", "315",
]);

/** Returns the code in canonical form if (and only if) it is verified. */
export function verifiedCode(code?: string | null): string | undefined {
  if (!code) return undefined;
  const c = code.trim().replace(/^(zeichen|z\.?|nr\.?)\s*/i, "").replace(",", ".");
  return VERIFIED_CODES.has(c) ? c : undefined;
}

/** Drop any sign number the AI produced that we cannot vouch for. */
export function sanitizeReading<T extends Pick<SignReading, "signs">>(reading: T): T {
  return {
    ...reading,
    signs: reading.signs.map((s) => ({ ...s, code: verifiedCode(s.code) })),
  };
}
