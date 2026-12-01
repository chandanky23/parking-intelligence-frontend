/**
 * "What applies around this point?" from the static parking cells. Runs on the device: the cell files are tiny,
 * and the live rule evaluation uses the same engine as the scanner.
 */
import { evaluate } from "@/lib/rules/evaluate";
import type { DriverProfile, Regulation, Verdict } from "@/lib/rules/types";
import { decodePolyline, distanceM } from "./geo";

/** d side, t type, o orientation, z zone tag, oz official zone, r rules, u unreadable tags, eur official price(s) per hour, x OSM and official data disagree, s where the rules come from */
export interface SideRec { d: "l" | "r"; t: string; o?: string; z?: string; oz?: string; r: Regulation[]; u?: string[]; eur?: number[]; x?: 1; s?: "official" | "bay" }
export interface WayRec { id: string; n?: string; g: string; s: SideRec[] }
export interface LotRec { id: string; k: string; t: string; n?: string; c?: number; h?: string; z?: string; g: string; r: Regulation[]; u?: string[] }
export interface MachRec { id: string; p: [number, number]; pay?: string[] }
/** k d = disabled bay, e = EV charging; p position [lat, lng]; c number of spaces when tagged */
export interface BayRec { id: string; k: "d" | "e"; p: [number, number]; c?: number }
export interface CellData { ways: WayRec[]; lots: LotRec[]; machines: MachRec[]; bays?: BayRec[] }

export interface NearWay { way: WayRec; distM: number; /** which side of the street the point is on, if clear */ side: "l" | "r" | null }

/** Distance from a point to a polyline (metres) and which side of it the point lies on. */
export function distToLine(lat: number, lng: number, pts: [number, number][]): { dist: number; side: "l" | "r" | null } {
  const k = 111_320, c = Math.cos(lat * (Math.PI / 180));
  const px = (pt: [number, number]) => [(pt[1] - lng) * k * c, (pt[0] - lat) * k] as const; // metres, point at origin
  let best = Infinity, side: "l" | "r" | null = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = px(pts[i]), [bx, by] = px(pts[i + 1]);
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < best) {
      best = d;
      // cross product of the segment direction with the vector to the origin (the point)
      const cross = dx * -ay - dy * -ax;
      side = d < 1.5 ? null : cross > 0 ? "l" : "r";
    }
  }
  return { dist: best, side };
}

export function nearestWays(cells: CellData[], lat: number, lng: number, maxM = 35): NearWay[] {
  const seen = new Set<string>();
  const out: NearWay[] = [];
  for (const c of cells) {
    for (const w of c.ways) {
      if (seen.has(w.id)) continue;
      seen.add(w.id);
      const { dist, side } = distToLine(lat, lng, decodePolyline(w.g));
      if (dist <= maxM) out.push({ way: w, distM: dist, side });
    }
  }
  return out.sort((a, b) => a.distM - b.distM);
}

const PARKABLE = new Set(["lane", "street_side", "on_kerb", "half_on_kerb", "bay", "marked", "unknown"]);

export interface SideAnswer {
  side: "l" | "r";
  type: string;
  verdict: Verdict | null;
  /** true when no rule is mapped and we assume ordinary free parking */
  assumedFree: boolean;
  zone?: string;
  uncertain: boolean;
  orientation?: string;
  /** parking:…=no: no parking space is mapped on this side. It is not a legal ban; the scanner gives the legal answer. */
  noSpaceMapped?: boolean;
  eur?: number[];
  /** OpenStreetMap and the official zone data disagree: tell the driver to check the sign */
  conflict?: boolean;
}

/** What applies on each side of a street at a given time, for a driver profile. */
export function answerSides(way: WayRec, now: Date, profile: DriverProfile = {}): SideAnswer[] {
  return way.s.map((s) => {
    if (s.t === "none") return { side: s.d, type: s.t, verdict: null, assumedFree: false, zone: s.z ?? s.oz, uncertain: false, orientation: s.o, noSpaceMapped: true };
    if (s.t === "separate") return { side: s.d, type: s.t, verdict: null, assumedFree: false, zone: s.z ?? s.oz, uncertain: false, orientation: s.o };
    const assumedFree = PARKABLE.has(s.t) && s.r.length === 0;
    const regs: Regulation[] = assumedFree ? [{ kind: "parking_allowed" }] : s.r;
    const verdict = evaluate({ kind: "parking_sign", regulations: regs, confidence: "high" }, now, profile);
    return { side: s.d, type: s.t, verdict, assumedFree, zone: s.z ?? s.oz, uncertain: !!s.u?.length || !!s.x, orientation: s.o, eur: s.eur, conflict: !!s.x };
  });
}

export function nearestMachines(cells: CellData[], lat: number, lng: number, n = 3): { m: MachRec; distM: number }[] {
  const seen = new Set<string>();
  const list: { m: MachRec; distM: number }[] = [];
  for (const c of cells) for (const m of c.machines) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    list.push({ m, distM: distanceM(lat, lng, m.p[0], m.p[1]) });
  }
  return list.sort((a, b) => a.distM - b.distM).slice(0, n);
}

/** Special bays within maxM metres of a point, nearest first. */
export function nearestBays(cells: CellData[], lat: number, lng: number, maxM = 25): { bay: BayRec; distM: number }[] {
  const seen = new Set<string>();
  const list: { bay: BayRec; distM: number }[] = [];
  for (const c of cells) for (const bay of c.bays ?? []) {
    if (seen.has(bay.id)) continue;
    seen.add(bay.id);
    const distM = distanceM(lat, lng, bay.p[0], bay.p[1]);
    if (distM <= maxM) list.push({ bay, distM });
  }
  return list.sort((a, b) => a.distM - b.distM);
}
