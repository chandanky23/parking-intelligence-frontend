/** "Only mine" on the map: which saved places and recent parking spots to show. Pure. */
import { distanceM } from "@/lib/osm/geo";
import type { Visit } from "./history";

export interface MinePin { id: string; lat: number; lng: number; label: string }
export const RECENT = 20;

/** The last parking spots, newest first, each place once (within `near` metres) and never where a favourite already is. */
export function recentPins(history: Visit[], favourites: { lat: number; lng: number }[], max = RECENT, near = 30): MinePin[] {
  const out: MinePin[] = [];
  for (const v of history) {
    if (out.length >= max) break;
    if (favourites.some((f) => distanceM(f.lat, f.lng, v.lat, v.lng) < near)) continue;
    if (out.some((o) => distanceM(o.lat, o.lng, v.lat, v.lng) < near)) continue;
    out.push({ id: v.id, lat: v.lat, lng: v.lng, label: v.street ?? "" });
  }
  return out;
}
