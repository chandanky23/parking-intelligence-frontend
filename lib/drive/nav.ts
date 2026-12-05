/** Helpers for the driving view: which turn comes next, which street we are on and which way the car points. Pure. */
import { snap, type LngLat, type Route, type Step } from "./route";

export interface Turn extends Step { inM: number; then: Step | null }

export function bearing(a: LngLat, b: LngLat): number {
  const c = Math.cos(a[1] * (Math.PI / 180));
  return (Math.atan2((b[0] - a[0]) * c, b[1] - a[1]) * 180 / Math.PI + 360) % 360;
}

/** Direction of the road where the driver is, or null when off the route. */
export function roadBearing(coords: LngLat[], lat: number, lng: number): number | null {
  let best = Infinity, dir: number | null = null;
  for (let i = 0; i < coords.length - 1; i++) {
    const off = snap([coords[i], coords[i + 1]], lat, lng).off;
    if (off < best) { best = off; dir = bearing(coords[i], coords[i + 1]); }
  }
  return best <= 40 ? dir : null;
}

const quiet = ({ type, modifier }: Step) => type === "depart" || (["new name", "continue", "notification"].includes(type) && (modifier === "straight" || !modifier));
const alongOf = (route: Route, s: Step) => snap(route.coords, s.at[1], s.at[0]).along;

/** The next instruction worth showing, how far away it is along the route, and the one after it. */
export function nextTurn(route: Route, lat: number, lng: number): Turn | null {
  const here = snap(route.coords, lat, lng).along;
  const ahead = (route.steps ?? []).filter((s) => !quiet(s) && alongOf(route, s) > here + 8);
  return ahead.length ? { ...ahead[0], inM: alongOf(route, ahead[0]) - here, then: ahead[1] ?? null } : null;
}

/** Name of the street the driver is on: that of the last step already passed. */
export function currentStreet(route: Route, lat: number, lng: number): string {
  const here = snap(route.coords, lat, lng).along;
  let name = "";
  for (const s of route.steps ?? []) if (alongOf(route, s) <= here + 8 && s.type !== "arrive") name = s.name;
  return name;
}

/**
 * Where to draw the car. Phone GPS in a city is often 10–30 m beside the road, so close to the route and going its
 * way we draw it on the line. Anywhere else the raw position is the honest one.
 */
export function onRoad(coords: LngLat[], lat: number, lng: number, heading: number | null, max = 30): { lat: number; lng: number } {
  const c = Math.cos(lat * (Math.PI / 180));
  let best = max, found = { lat, lng };
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i], b = coords[i + 1];
    const dx = (b[0] - a[0]) * c, dy = b[1] - a[1], len2 = dx * dx + dy * dy;
    if (!len2) continue;
    if (heading !== null && Math.abs(((bearing(a, b) - heading + 540) % 360) - 180) > 60) continue;
    const t = Math.max(0, Math.min(1, ((lng - a[0]) * c * dx + (lat - a[1]) * dy) / len2));
    const p = { lng: a[0] + t * (b[0] - a[0]), lat: a[1] + t * (b[1] - a[1]) };
    const off = Math.hypot((p.lng - lng) * c, p.lat - lat) * 111_320;
    if (off <= best) { best = off; found = p; }
  }
  return found;
}
