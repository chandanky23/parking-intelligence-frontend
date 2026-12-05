/**
 * "Where can I leave the car?" for the last stretch of a drive: the streets and car parks around the driver,
 * judged by the same rules engine as the map. Pure. Only rules we actually have are offered: never a street
 * where free parking is merely assumed, unclear, disputed, residents only or banned.
 */
import type { DriverProfile } from "@/lib/rules/types";
import { decodePolyline, distanceM } from "@/lib/osm/geo";
import { answerSides, type CellData, type SideAnswer } from "@/lib/osm/query";
import { classify } from "@/lib/osm/style";
import { bearing } from "./nav";

/** free: no charge and no limit coming · until: no charge, but that ends · limit: disc or maximum stay · paid · garage */
export type ParkKind = "free" | "until" | "limit" | "paid" | "garage";
export type Direction = "left" | "right" | "ahead";

export interface ParkOption {
  id: string;
  kind: ParkKind;
  dir: Direction;
  /** straight-line metres from the car */
  distM: number;
  lat: number;
  lng: number;
  name?: string;
  wayId?: string;
  side?: "l" | "r";
  eur?: number;
  /** ISO: when the current situation changes */
  changesAt?: string;
  maxStay?: number;
}

export const KIND_ORDER: ParkKind[] = ["free", "until", "limit", "paid", "garage"];
const RADIUS = 250;
/** this close to a street line, the car is on that street, so its two sides are "left" and "right" */
const ON_STREET = 14;
/** on our own street the spot to head for lies this far ahead, not under the car */
const AHEAD = 40;

/** Signed angle from the heading to a target bearing: negative = left, positive = right. */
export const relative = (heading: number, to: number) => ((((to - heading) % 360) + 540) % 360) - 180;

/** The closest point of a line to the car, and the direction the line runs there. */
function closest(lat: number, lng: number, pts: [number, number][]) {
  const k = 111_320, c = Math.cos(lat * (Math.PI / 180));
  let best = { dist: Infinity, lat: pts[0][0], lng: pts[0][1], runs: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [aLat, aLng] = pts[i], [bLat, bLng] = pts[i + 1];
    const ax = (aLng - lng) * k * c, ay = (aLat - lat) * k;
    const dx = (bLng - aLng) * k * c, dy = (bLat - aLat) * k, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    const dist = Math.hypot(ax + t * dx, ay + t * dy);
    if (dist < best.dist) best = { dist, lat: aLat + t * (bLat - aLat), lng: aLng + t * (bLng - aLng), runs: bearing([aLng, aLat], [bLng, bLat]) };
  }
  return best;
}

function kindOf(a: SideAnswer): { kind: ParkKind; changesAt?: string; maxStay?: number; eur?: number } | null {
  const v = a.verdict;
  if (!v || a.weak || a.uncertain || a.assumedFree || a.noSpaceMapped) return null;
  const cls = classify(a);
  const changesAt = v.nextChange?.at;
  if (cls === "free") return changesAt ? { kind: "until", changesAt } : { kind: "free" };
  if (cls !== "paid") return null;
  if (v.requirements.some((r) => r.type === "short_stop_only")) return null;
  if (v.requirements.some((r) => r.type === "ticket")) return { kind: "paid", changesAt, ...(a.eur?.length ? { eur: Math.max(...a.eur) } : {}) };
  const limit = v.requirements.find((r) => r.type === "max_stay" || r.type === "parking_disc");
  return limit ? { kind: "limit", changesAt, maxStay: "minutes" in limit ? limit.minutes : undefined } : null;
}

export function parkingOptions(
  cells: CellData[], at: Date, profile: DriverProfile,
  car: { lat: number; lng: number; heading: number },
): ParkOption[] {
  const out: ParkOption[] = [];
  const seen = new Set<string>();
  for (const c of cells) {
    for (const w of c.ways) {
      if (seen.has(w.id)) continue;
      seen.add(w.id);
      const pts = decodePolyline(w.g);
      if (pts.length < 2) continue;
      const near = closest(car.lat, car.lng, pts);
      if (near.dist > RADIUS) continue;
      // a street is often stored in short pieces: the one starting just ahead is still "our street"
      const h = car.heading * (Math.PI / 180);
      const front = closest(car.lat + (AHEAD * Math.cos(h)) / 111_320, car.lng + (AHEAD * Math.sin(h)) / (111_320 * Math.cos(car.lat * (Math.PI / 180))), pts);
      const along = (runs: number) => Math.abs(Math.cos(relative(car.heading, runs) * (Math.PI / 180))) > 0.7;
      const onIt = (near.dist <= ON_STREET && along(near.runs)) || (front.dist <= ON_STREET && along(front.runs));
      const spot = onIt ? front : near;
      const spotM = distanceM(car.lat, car.lng, spot.lat, spot.lng);
      // this piece ends right here: nothing left of it to drive to
      if (onIt && spotM < AHEAD / 2) continue;
      // is the way drawn in the direction we drive? then its left side is our left side
      const sameWay = Math.abs(relative(car.heading, spot.runs)) < 90;
      const rel = relative(car.heading, bearing([car.lng, car.lat], [spot.lng, spot.lat]));
      if (!onIt && Math.abs(rel) > 100) continue; // behind us
      for (const a of answerSides(w, at, profile)) {
        const k = kindOf(a);
        if (!k) continue;
        const dir: Direction = onIt ? ((a.side === "l") === sameWay ? "left" : "right") : Math.abs(rel) <= 30 ? "ahead" : rel < 0 ? "left" : "right";
        out.push({ id: `${w.id}${a.side}`, ...k, dir, distM: Math.round(spotM), lat: spot.lat, lng: spot.lng, name: w.n, wayId: w.id, side: a.side });
      }
    }
    for (const l of c.lots) {
      if (l.k === "bay" || seen.has(l.id)) continue;
      seen.add(l.id);
      const pts = decodePolyline(l.g);
      if (!pts.length) continue;
      const lat = pts.reduce((s, p) => s + p[0], 0) / pts.length, lng = pts.reduce((s, p) => s + p[1], 0) / pts.length;
      const distM = distanceM(car.lat, car.lng, lat, lng);
      const rel = relative(car.heading, bearing([car.lng, car.lat], [lng, lat]));
      // private and customer car parks are not offered
      if (distM > RADIUS || Math.abs(rel) > 100 || l.u?.some((u) => /^access=(private|customers|no)$/.test(u))) continue;
      out.push({ id: l.id, kind: "garage", dir: Math.abs(rel) <= 30 ? "ahead" : rel < 0 ? "left" : "right", distM: Math.round(distM), lat, lng, name: l.n });
    }
  }
  // nearest first inside each kind; one entry per street name, direction and kind
  const keys = new Set<string>();
  return out
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.distM - b.distM)
    .filter((o) => { const key = `${o.kind}|${o.dir}|${o.name ?? o.id}`; if (keys.has(key)) return false; keys.add(key); return true; });
}

/** The three rows of the narrow column: the best of each kind first, then whatever is next. */
export function topOptions(all: ParkOption[], n = 3): ParkOption[] {
  const first = KIND_ORDER.flatMap((k) => all.find((o) => o.kind === k) ?? []);
  const rest = all.filter((o) => !first.includes(o));
  return [...first, ...rest].slice(0, n);
}
