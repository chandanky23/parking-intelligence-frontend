/**
 * "What applies around this point?" from the static parking cells. Runs on the device: the cell files are tiny,
 * and the live rule evaluation uses the same engine as the scanner.
 */
import { evaluate } from "@/lib/rules/evaluate";
import type { DriverProfile, Regulation, TimeWindow, Verdict } from "@/lib/rules/types";
import { decodePolyline, distanceM } from "./geo";

/**
 * d side, t type, o orientation, z zone tag, oz official zone, r rules, u unreadable tags, eur official price(s) per hour, s where the rules come from.
 * x = OSM and the official zone data disagree: 1 = they list different paid hours (r holds the official ones, ro the OSM ones, absent when OSM
 * gives no hours); 2 = OSM says free (fee=no) while the official zone says paid at ro.
 */
export interface SideRec { d: "l" | "r"; t: string; o?: string; z?: string; oz?: string; r: Regulation[]; u?: string[]; eur?: number[]; x?: 1 | 2; ro?: TimeWindow[]; s?: "official" | "bay" }
export interface WayRec { id: string; n?: string; g: string; s: SideRec[] }
export interface LotRec { id: string; k: string; t: string; n?: string; c?: number; h?: string; z?: string; g: string; r: Regulation[]; u?: string[]; mh?: number }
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

/** Does a tap here select anything (a street within r metres or a special bay)? A tap that selects nothing must not reopen a closed details card. */
export function tapHits(cells: CellData[], lat: number, lng: number, r = 40): boolean {
  return nearestWays(cells, lat, lng, r).length > 0 || nearestBays(cells, lat, lng, 25).length > 0;
}

const PARKABLE = new Set(["lane", "street_side", "on_kerb", "half_on_kerb", "bay", "marked", "unknown"]);

/** Why a side is shown as "unclear" although the data holds a rule: private / customer parking, or a loading zone whose hours are missing. */
export type Weak = "private" | "loading_hours" | "conflict_free";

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
  /** the rules this answer was computed from (both sources merged, the stricter one wins) */
  regs: Regulation[];
  /** the evidence is too weak to call it a ban; shown as unclear (slate), never as free */
  weak?: Weak;
  /** the raw record, for the explanation */
  rec: SideRec;
}

const BLOCKING = new Set(["no_stopping", "no_parking", "residents_only", "disabled_only", "loading_only", "ev_charging_only", "taxi_only", "car_sharing_only"]);
const NOT_PUBLIC = /^access=(private|customers|no)$/;

/** Both sources merged for a side where they disagree: the official paid hours stay, and the other source's paid hours are added (the stricter one wins). */
export function mergedRegs(s: SideRec): Regulation[] {
  if (!s.x || !s.ro?.length) return s.r;
  const paid = s.r.find((r) => r.kind === "paid");
  const extra: Regulation = paid
    ? { ...paid, when: s.ro }
    : { kind: "paid", when: s.ro, ...(s.z ? { exemptions: ["residents" as const], permitZone: s.z } : {}) };
  return [...s.r, extra];
}

/** What applies on each side of a street at a given time, for a driver profile. */
export function answerSides(way: WayRec, now: Date, profile: DriverProfile = {}, statusOnly = false): SideAnswer[] {
  return way.s.map((s) => {
    const base = { side: s.d, type: s.t, zone: s.z ?? s.oz, orientation: s.o, rec: s };
    if (s.t === "none") return { ...base, verdict: null, assumedFree: false, uncertain: false, noSpaceMapped: true, regs: s.r };
    if (s.t === "separate") return { ...base, verdict: null, assumedFree: false, uncertain: false, regs: s.r };
    const merged = mergedRegs(s);
    const notPublic = !!s.u?.some((u) => NOT_PUBLIC.test(u)) && !merged.some((r) => BLOCKING.has(r.kind));
    if (notPublic) return { ...base, verdict: null, assumedFree: false, uncertain: true, eur: s.eur, conflict: !!s.x, regs: merged, weak: "private" as const };
    const assumedFree = PARKABLE.has(s.t) && merged.length === 0;
    const regs: Regulation[] = assumedFree ? [{ kind: "parking_allowed" }] : merged;
    const verdict = evaluate({ kind: "parking_sign", regulations: regs, confidence: "high" }, now, profile, { statusOnly });
    // a loading zone without hours that contradicts the official paid-zone data is not a confirmed all-day ban
    const loading = merged.filter((r) => r.kind === "loading_only");
    const weakLoading = !!s.x && verdict.status === "not_allowed" && verdict.driver === "loading_only" && loading.every((r) => !r.when?.length);
    // the two sources disagree and the time is outside the paid window we know: never say "free" for sure
    const weakFree = !!s.x && !weakLoading && !assumedFree && verdict.status === "allowed";
    return {
      ...base, verdict: weakLoading || weakFree ? null : verdict, assumedFree, uncertain: !!s.u?.length || !!s.x, eur: s.eur, conflict: !!s.x,
      regs, ...(weakLoading ? { weak: "loading_hours" as const } : weakFree ? { weak: "conflict_free" as const } : {}),
    };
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
