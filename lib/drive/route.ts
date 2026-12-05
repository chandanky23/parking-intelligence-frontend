/**
 * Driving routes. The road network (one-ways, turn restrictions, where a car can really go) comes from OpenStreetMap
 * through an OSRM-compatible routing server. There is NO live traffic: the time is the typical driving time.
 */

export type LngLat = [number, number];

export interface Route {
  distanceM: number;
  durationS: number;
  /** [lng, lat] points along the road */
  coords: LngLat[];
  /** turn instructions (driving only) */
  steps?: Step[];
}

export interface Lane { dir: string; valid: boolean }
export interface Step { type: string; modifier: string; name: string; ref?: string; dest?: string; exit: number | null; at: LngLat; lanes?: Lane[] }

interface OsrmStep {
  name?: string; ref?: string; destinations?: string;
  maneuver?: { type?: string; modifier?: string; exit?: number; location?: LngLat };
  intersections?: { lanes?: { indications?: string[]; valid?: boolean }[] }[];
}

/** Keep at most `max` points, always the first and the last (straight lines between kept points stay on the road at city scale). */
export function thin(coords: LngLat[], max = 300): LngLat[] {
  if (coords.length <= max) return coords;
  const out: LngLat[] = [];
  const step = (coords.length - 1) / (max - 1);
  for (let i = 0; i < max; i++) out.push(coords[Math.round(i * step)]);
  return out;
}

export function parseOsrm(json: unknown): Route | null {
  const r = (json as { code?: string; routes?: { distance?: number; duration?: number; geometry?: { coordinates?: unknown }; legs?: { steps?: OsrmStep[] }[] }[] } | null);
  if (!r || r.code !== "Ok" || !r.routes?.length) return null;
  const rt = r.routes[0];
  const raw = rt.geometry?.coordinates;
  if (!Array.isArray(raw) || raw.length < 2 || !Number.isFinite(rt.distance) || !Number.isFinite(rt.duration)) return null;
  const coords = raw.filter((p): p is LngLat => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [p[0], p[1]] as LngLat);
  if (coords.length < 2) return null;
  const steps = (rt.legs ?? []).flatMap((l) => l.steps ?? []).flatMap((s): Step[] => {
    const m = s.maneuver;
    if (!m?.type || !Array.isArray(m.location)) return [];
    // a lane can allow several directions: for the right lane show the one we take
    const lanes = s.intersections?.[0]?.lanes?.map((l) => ({ dir: (l.valid && l.indications?.find((d) => d === m.modifier)) || l.indications?.[0] || "none", valid: !!l.valid }));
    return [{
      type: m.type, modifier: m.modifier ?? "", name: s.name ?? "", exit: m.exit ?? null, at: m.location,
      ...(s.ref ? { ref: s.ref } : {}), ...(s.destinations ? { dest: s.destinations } : {}), ...(lanes?.length ? { lanes } : {}),
    }];
  });
  return { distanceM: Math.round(rt.distance as number), durationS: Math.round(rt.duration as number), coords: thin(coords, 800), ...(steps.length ? { steps } : {}) };
}

const K = 111_320;
/** Metres from a point to a [lng,lat] polyline, and how far along the line (metres from its start) the closest point is. */
export function snap(coords: LngLat[], lat: number, lng: number): { off: number; along: number; total: number } {
  const c = Math.cos(lat * (Math.PI / 180));
  const xy = (p: LngLat) => [(p[0] - lng) * K * c, (p[1] - lat) * K] as const;
  let best = Infinity, bestAlong = 0, run = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const [ax, ay] = xy(coords[i]), [bx, by] = xy(coords[i + 1]);
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy, len = Math.sqrt(len2);
    const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < best) { best = d; bestAlong = run + t * len; }
    run += len;
  }
  return { off: best, along: bestAlong, total: run };
}

/** Remaining distance and time on a route, from where the driver is. Time scales with the distance left. */
export function progress(route: Route, lat: number, lng: number): { off: number; remainingM: number; remainingS: number } {
  const s = snap(route.coords, lat, lng);
  const left = Math.max(0, s.total - s.along);
  return { off: s.off, remainingM: left, remainingS: s.total > 0 ? Math.round(route.durationS * (left / s.total)) : 0 };
}

export const formatKm = (m: number, lang: "de" | "en") => {
  if (m < 950) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  const v = (m / 1000).toFixed(1);
  return `${lang === "de" ? v.replace(".", ",") : v} km`;
};
export const formatMin = (s: number) => `${Math.max(1, Math.round(s / 60))} min`;

/**
 * Close enough to the destination to start looking for parking: by road, or as the crow flies. One-way streets can
 * leave a long loop to drive while the destination is just across the road.
 */
export function nearGoal(leftM: number | null, at: { lat: number; lng: number } | null, goal: { lat: number; lng: number } | null, within = 300): boolean {
  if (leftM !== null && leftM < within) return true;
  if (!at || !goal) return false;
  const p: LngLat = [goal.lng, goal.lat];
  return snap([p, p], at.lat, at.lng).off < within;
}
