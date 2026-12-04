/** Pure rules for the on-device parking history. Newest first. */
export interface Visit { id: string; lat: number; lng: number; parkedAt: string; /** null until the driver taps "End parking" */ endedAt: string | null; street: string | null; zone: string | null }

export const MAX_HISTORY = 200;
export const PAGE = 20;

export const addVisit = (list: Visit[], v: Visit): Visit[] => [v, ...list.filter((x) => x.id !== v.id)].slice(0, MAX_HISTORY);
export const patchVisit = (list: Visit[], id: string, patch: Partial<Visit>): Visit[] => list.map((v) => (v.id === id ? { ...v, ...patch } : v));
export const endVisit = (list: Visit[], id: string, at: string): Visit[] => list.map((v) => (v.id === id && !v.endedAt ? { ...v, endedAt: at } : v));

/** Minutes parked, only when the driver ended it. We never guess. */
export const parkedMinutes = (v: Visit): number | null =>
  v.endedAt ? Math.max(1, Math.round((Date.parse(v.endedAt) - Date.parse(v.parkedAt)) / 60_000)) : null;
