/** The legal limit of the road the driver is on, from the speed files (public/parking/speed). */
import { decodePolyline, geohashEncode } from "@/lib/osm/geo";
import { limitAt, type Limit, type SpeedRec } from "@/lib/osm/speed";
import { bearing } from "./nav";

export const speedCellOf = (lat: number, lng: number) => geohashEncode(lat, lng, 5);

const cache = new Map<string, Promise<SpeedRec[]>>();
export function loadSpeedCell(hash: string): Promise<SpeedRec[]> {
  let p = cache.get(hash);
  if (!p) {
    p = fetch(`/parking/speed/${hash}.json`)
      .then(async (r) => (r.ok && (r.headers.get("content-type") ?? "").includes("json") ? ((await r.json()) as { ways: SpeedRec[] }).ways : []))
      .catch(() => { cache.delete(hash); return []; });
    cache.set(hash, p);
  }
  return p;
}

const decoded = new WeakMap<SpeedRec, [number, number][]>();
const pts = (r: SpeedRec) => decoded.get(r) ?? (decoded.set(r, decodePolyline(r.g)), decoded.get(r)!);

/** How far apart two directions are, ignoring which way along the road (0..90 degrees). */
const apart = (a: number, b: number) => { const d = Math.abs(((a - b + 540) % 360) - 180); return Math.min(d, 180 - d); };

/**
 * The street within `reach` metres that runs the way we are going (`course` degrees), nearest first.
 * Crossing streets are ignored by their direction, so a junction does not flash the side street's limit.
 */
export function roadAt(ways: SpeedRec[], lat: number, lng: number, course: number | null, reach = 28): SpeedRec | null {
  const k = 111_320, c = Math.cos(lat * (Math.PI / 180));
  let best: SpeedRec | null = null, bestD = reach;
  for (const w of ways) {
    const p = pts(w);
    for (let i = 0; i < p.length - 1; i++) {
      const ax = (p[i][1] - lng) * k * c, ay = (p[i][0] - lat) * k, bx = (p[i + 1][1] - lng) * k * c, by = (p[i + 1][0] - lat) * k;
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
      const d = Math.hypot(ax + t * dx, ay + t * dy);
      if (d >= bestD) continue;
      if (course !== null && apart(bearing([p[i][1], p[i][0]], [p[i + 1][1], p[i + 1][0]]), course) > 40) continue;
      best = w; bestD = d;
    }
  }
  return best;
}

/** Along the way we are going, else (a bend, a wide road drawn as two lanes) the nearest street within 12 m whatever its direction. */
function pick(ways: SpeedRec[], lat: number, lng: number, course: number | null): SpeedRec | null {
  return roadAt(ways, lat, lng, course) ?? (course !== null ? roadAt(ways, lat, lng, null, 12) : null);
}

export function limitHere(ways: SpeedRec[], lat: number, lng: number, course: number | null, at: Date): { limit: Limit; rec: SpeedRec } | null {
  const rec = pick(ways, lat, lng, course);
  const limit = rec ? limitAt(rec, at) : null;
  return rec && limit ? { limit, rec } : null;
}
