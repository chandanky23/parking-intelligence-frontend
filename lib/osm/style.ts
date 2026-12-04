/**
 * Turns parking cells into what the map draws. One coloured line per street side, so "can I park here" is visible at a glance:
 *   green = free · amber = paid / conditions · violet = residents only · red = no parking / no stopping · slate = unclear · grey = nothing mapped
 */
import type { DriverProfile } from "@/lib/rules/types";
import { decodePolyline } from "./geo";
import { answerSides, type CellData, type SideAnswer, type WayRec } from "./query";

export type ParkClass = "free" | "free_assumed" | "paid" | "residents" | "ban" | "unclear" | "none";

/** High-contrast colours that stay readable on the light base map. */
export const CLASS_COLOR: Record<ParkClass, string> = {
  free: "#0f9d58",
  free_assumed: "#0f9d58",
  paid: "#f59e0b",
  residents: "#7c3aed",
  ban: "#e11d48",
  unclear: "#475569",
  none: "#94a3b8",
};

export function classify(a: SideAnswer): ParkClass {
  if (a.noSpaceMapped) return "none";
  if (a.weak) return "unclear";
  const v = a.verdict;
  if (!v) return "unclear";
  switch (v.status) {
    case "allowed": return a.assumedFree ? "free_assumed" : "free";
    case "allowed_conditions": return "paid";
    case "residents_only": return "residents";
    case "not_allowed": return "ban";
    default: return "unclear";
  }
}

export interface Feat<G> { type: "Feature"; geometry: G; properties: Record<string, string | number> }
export type Line = Feat<{ type: "LineString"; coordinates: [number, number][] }>;
export type Pt = Feat<{ type: "Point"; coordinates: [number, number] }>;

/** The lines (one per street side) of one way at a given time. Colour class in c, uncertain flag in chk, stable key in k. */
export function wayLines(w: WayRec, at: Date, profile: DriverProfile = {}): Line[] {
  const coords = decodePolyline(w.g).map(([la, ln]) => [ln, la] as [number, number]);
  if (coords.length < 2) return [];
  return answerSides(w, at, profile, true).map((a) => ({
    type: "Feature",
    geometry: { type: "LineString", coordinates: coords },
    properties: { id: w.id, k: `${w.id}${a.side}`, d: a.side, c: classify(a), chk: a.uncertain ? 1 : 0 },
  }));
}

/** One line per street side, with its colour class at the given time. Ways shared by several cells are drawn once. */
export function streetFeatures(cells: CellData[], at: Date, profile: DriverProfile = {}): Line[] {
  const seen = new Set<string>();
  const out: Line[] = [];
  for (const c of cells) {
    for (const w of c.ways) {
      if (seen.has(w.id)) continue;
      seen.add(w.id);
      out.push(...wayLines(w, at, profile));
    }
  }
  return out;
}

const centre = (pts: [number, number][]): [number, number] => [pts.reduce((s, p) => s + p[1], 0) / pts.length, pts.reduce((s, p) => s + p[0], 0) / pts.length];

/** Garages and car parks (points) for the "P" markers. */
export function lotFeatures(cells: CellData[]): Pt[] {
  const seen = new Set<string>();
  const out: Pt[] = [];
  for (const c of cells) for (const l of c.lots) {
    if (seen.has(l.id)) continue;
    seen.add(l.id);
    out.push({ type: "Feature", geometry: { type: "Point", coordinates: centre(decodePolyline(l.g)) }, properties: { id: l.id, k: l.k, n: l.n ?? "", cap: l.c ?? 0, mh: l.mh ?? 0 } });
  }
  return out;
}

export function machineFeatures(cells: CellData[]): Pt[] {
  const seen = new Set<string>();
  const out: Pt[] = [];
  for (const c of cells) for (const m of c.machines) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    out.push({ type: "Feature", geometry: { type: "Point", coordinates: [m.p[1], m.p[0]] }, properties: { id: m.id } });
  }
  return out;
}

/** Disabled / EV bays as points for one map layer. k = "d" | "e", c = number of spaces (0 when not tagged). */
export function bayFeatures(cells: CellData[]): Pt[] {
  const seen = new Set<string>();
  const out: Pt[] = [];
  for (const c of cells) for (const b of c.bays ?? []) {
    if (seen.has(b.id)) continue;
    seen.add(b.id);
    out.push({ type: "Feature", geometry: { type: "Point", coordinates: [b.p[1], b.p[0]] }, properties: { id: b.id, k: b.k, c: b.c ?? 0 } });
  }
  return out;
}
