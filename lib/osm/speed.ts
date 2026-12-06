/**
 * Legal speed limits from OpenStreetMap: the plain limit and the timed ones ("30 @ (Mo-Fr 07:00-19:00)").
 * Only what is tagged is known: a street with no tag has no limit shown (we never assume 50).
 */
import type { Day } from "@/lib/rules/types";
import { localParts } from "@/lib/rules/time";
import { parseConditional, parseHours } from "./hours";

/** [lng,lat] points are stored as an encoded polyline in g; v = km/h or 0 when unknown; c = timed limits. */
export interface SpeedRec { g: string; v: number; c?: { v: number; h: string }[] }

/** "30", "DE:zone30", "DE:urban" ... as km/h, or null when it is not a number we can show ("none", "signals", mph...). */
export function parseSpeed(raw: string | undefined): number | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (/^\d{1,3}$/.test(s)) { const n = Number(s); return n >= 5 && n <= 130 ? n : null; }
  const z = /^de:(?:zone)?(\d{2,3})$/.exec(s);
  if (z) return Number(z[1]);
  if (s === "de:urban") return 50;
  if (s === "de:rural") return 100;
  if (s === "walk" || s === "de:living_street") return 7;
  return null;
}

/** What to keep for a street, from its OSM tags; null when there is nothing usable. */
export function convertSpeed(tags: Record<string, string>): { v: number; c?: { v: number; h: string }[] } | null {
  const v = parseSpeed(tags.maxspeed) ?? parseSpeed(tags["zone:maxspeed"]) ?? parseSpeed(tags["maxspeed:forward"]) ?? 0;
  const c: { v: number; h: string }[] = [];
  for (const it of parseConditional(tags["maxspeed:conditional"] ?? tags["maxspeed:forward:conditional"] ?? "") ?? []) {
    const n = parseSpeed(it.value);
    if (n !== null && parseHours(it.cond)) c.push({ v: n, h: it.cond });
  }
  if (!v && !c.length) return null;
  return { v, ...(c.length ? { c } : {}) };
}

export interface Limit { kmh: number; /** the limit comes from a timed rule that applies now */ timed: boolean; /** a timed rule exists for this street (applies now or not) */ hasTimed: boolean }

/** The limit that applies at a given moment, or null when the street has none we know. */
export function limitAt(rec: Pick<SpeedRec, "v" | "c">, at: Date): Limit | null {
  const hasTimed = !!rec.c?.length;
  if (hasTimed) {
    const p = localParts(at);
    for (const r of rec.c!) {
      const s = parseHours(r.h);
      if (s && (s.days[p.day as Day] ?? []).some(([a, b]) => p.minutes >= a && p.minutes < b)) return { kmh: r.v, timed: true, hasTimed };
    }
  }
  return rec.v ? { kmh: rec.v, timed: false, hasTimed } : null;
}

/** Shortest readable form of the hours of a timed limit, for the small caption under the sign: "Mo–Fr 7–19". */
export function timedCaption(rec: Pick<SpeedRec, "c">): string {
  const h = rec.c?.[0]?.h ?? "";
  const m = /^([A-Za-z,\- ]+?)\s+(\d{1,2}):\d{2}\s*-\s*(\d{1,2}):\d{2}$/.exec(h.trim());
  return m ? `${m[1].replace(/-/g, "–")} ${Number(m[2])}–${Number(m[3])}` : h;
}
