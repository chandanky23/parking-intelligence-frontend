/**
 * Parking along the road ahead: which street sides near the route can be parked on, how far ahead each starts,
 * and on which side of the car it is. Pure; the component passes in the street lines it already draws.
 */
import { snap, type LngLat } from "./route";
import type { Line } from "@/lib/osm/style";

export type AheadClass = "free" | "paid" | "residents";
export interface Ahead {
  cls: AheadClass;
  /** side of the car when driving the route */
  side: "left" | "right" | "both";
  /** metres until the stretch begins (0 = you are on it) */
  distM: number;
  lengthM: number;
  key: string;
}

const CANDIDATE = new Set<string>(["free", "paid", "residents"]);

/** The line with a point at least every 15 m, so a long straight street is not judged by its two ends only. */
function dense(pts: LngLat[], step = 15): LngLat[] {
  const out: LngLat[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const m = Math.hypot((bx - ax) * Math.cos(ay * (Math.PI / 180)), by - ay) * 111_320;
    const n = Math.floor(m / step);
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / (n + 1), ay + ((by - ay) * k) / (n + 1)]);
    out.push(pts[i]);
  }
  return out;
}

/**
 * Street sides within `reach` metres ahead along the route that lie right beside it (within `beside` metres).
 * Sorted nearest first. Only rules we are sure of (not "to be checked") are offered.
 */
export function parkingAhead(lines: Line[], route: LngLat[], at: { lat: number; lng: number }, reach = 350, beside = 22): Ahead[] {
  if (route.length < 2) return [];
  const here = snap(route, at.lat, at.lng).along;
  const out: Ahead[] = [];
  for (const l of lines) {
    const p = l.properties;
    if (!CANDIDATE.has(String(p.c)) || p.chk === 1) continue;
    const pts = l.geometry.coordinates;
    if (pts.length < 2) continue;
    // cheap reject: the street must start near us at all
    if (snap([pts[0], pts[pts.length - 1]], at.lat, at.lng).off > reach + 150) continue;
    let lo = Infinity, hi = -Infinity, firstAlong = NaN, lastAlong = NaN;
    for (const q of dense(pts)) {
      const s = snap(route, q[1], q[0]);
      if (s.off > beside) continue;
      if (Number.isNaN(firstAlong)) firstAlong = s.along;
      lastAlong = s.along;
      lo = Math.min(lo, s.along); hi = Math.max(hi, s.along);
    }
    if (!Number.isFinite(lo) || hi < here + 5) continue;
    const distM = Math.max(0, lo - here);
    if (distM > reach) continue;
    // the way's own direction decides what "l" and "r" mean; flip them if the route runs the other way along it
    const same = lastAlong >= firstAlong;
    const left = (p.d === "l") === same;
    out.push({ cls: p.c as AheadClass, side: left ? "left" : "right", distM, lengthM: Math.max(0, hi - Math.max(lo, here)), key: String(p.k) });
  }
  return out.filter((a) => a.lengthM >= 8).sort((a, b) => a.distM - b.distM);
}

/** Collapse neighbours of the same kind and side (a street is cut into many pieces) into one. */
export function merge(items: Ahead[], gap = 25): Ahead[] {
  const out: Ahead[] = [];
  for (const a of items) {
    const prev = out.find((o) => o.cls === a.cls && o.side === a.side && a.distM <= o.distM + o.lengthM + gap);
    if (prev) prev.lengthM = Math.max(prev.lengthM, a.distM + a.lengthM - prev.distM);
    else out.push({ ...a });
  }
  return out;
}

/** The same kind of parking on both sides at about the same place is one line: "on both sides". */
export function bothSides(items: Ahead[], within = 40): Ahead[] {
  const out: Ahead[] = [];
  for (const a of items) {
    const mate = a.side === "both" ? undefined : out.find((o) => o.cls === a.cls && o.side !== "both" && o.side !== a.side && Math.abs(o.distM - a.distM) <= within);
    if (mate) { mate.side = "both"; mate.distM = Math.min(mate.distM, a.distM); mate.lengthM = Math.max(mate.lengthM, a.lengthM); }
    else out.push({ ...a });
  }
  return out.sort((x, y) => x.distM - y.distM);
}
