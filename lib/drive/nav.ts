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
