/** Loads the static parking cells (public/parking/cells/<geohash6>.json) around a place. Each cell is fetched once per visit. */
import { geohashEncode, geohashNeighbours } from "./geo";
import type { CellData } from "./query";

const cache = new Map<string, Promise<CellData | null>>();

export function loadCell(hash: string): Promise<CellData | null> {
  let p = cache.get(hash);
  if (!p) {
    p = fetch(`/parking/cells/${hash}.json`)
      .then(async (r) => {
        if (r.status === 404 || !(r.headers.get("content-type") ?? "").includes("json")) return null; // outside the covered area
        if (!r.ok) throw new Error(String(r.status));
        return (await r.json()) as CellData;
      })
      .catch((e) => {
        cache.delete(hash); // allow a retry after a network error
        throw e;
      });
    cache.set(hash, p);
  }
  return p;
}

/** The cell at a point and its 8 neighbours. */
export const cellsAround = (lat: number, lng: number): string[] => geohashNeighbours(geohashEncode(lat, lng, 6));

/** The cells needed to cover a map view: a 3×3 sample of the visible area. */
export function cellsForView(south: number, west: number, north: number, east: number): string[] {
  const out = new Set<string>();
  for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) out.add(geohashEncode(south + ((north - south) * i) / 2, west + ((east - west) * j) / 2, 6));
  return [...out];
}
