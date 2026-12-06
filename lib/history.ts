/** Pure rules for the on-device parking history. Newest first. */
export const TAGS = ["easy", "hard", "sign", "machine", "ticket"] as const;
export type Tag = (typeof TAGS)[number];
export const NOTE_MAX = 140;

export interface Visit {
  id: string; lat: number; lng: number; parkedAt: string;
  /** null until the driver taps "End parking" */
  endedAt: string | null; street: string | null; zone: string | null;
  /** what the driver said about the spot when ending it; stays on the phone */
  tags?: Tag[]; note?: string;
}

export const MAX_HISTORY = 200;
export const PAGE = 20;

export const addVisit = (list: Visit[], v: Visit): Visit[] => [v, ...list.filter((x) => x.id !== v.id)].slice(0, MAX_HISTORY);
export const patchVisit = (list: Visit[], id: string, patch: Partial<Visit>): Visit[] => list.map((v) => (v.id === id ? { ...v, ...patch } : v));
export const endVisit = (list: Visit[], id: string, at: string): Visit[] => list.map((v) => (v.id === id && !v.endedAt ? { ...v, endedAt: at } : v));

/** Minutes parked, only when the driver ended it. We never guess. */
export const parkedMinutes = (v: Visit): number | null =>
  v.endedAt ? Math.max(1, Math.round((Date.parse(v.endedAt) - Date.parse(v.parkedAt)) / 60_000)) : null;

/** Only known tags, each once; "easy" and "hard" exclude each other (the first one given wins). */
export function cleanTags(tags: string[]): Tag[] {
  const out: Tag[] = [];
  for (const t of tags) {
    if (!(TAGS as readonly string[]).includes(t) || out.includes(t as Tag)) continue;
    if ((t === "easy" && out.includes("hard")) || (t === "hard" && out.includes("easy"))) continue;
    out.push(t as Tag);
  }
  return out;
}

/** Save what the driver said when ending a visit. An empty answer removes the fields. */
export function tagVisit(list: Visit[], id: string, tags: string[], note: string): Visit[] {
  const t = cleanTags(tags), n = note.trim().slice(0, NOTE_MAX);
  return list.map((v) => {
    if (v.id !== id) return v;
    const { tags: _t, note: _n, ...rest } = v; // eslint-disable-line @typescript-eslint/no-unused-vars
    return { ...rest, ...(t.length ? { tags: t } : {}), ...(n ? { note: n } : {}) };
  });
}
