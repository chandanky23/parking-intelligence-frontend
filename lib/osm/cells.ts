/** Loads the static parking cells (public/parking/cells/<geohash6>.json) around a place. Each cell is fetched once per visit. */
import { geohashCenter, geohashEncode, geohashNeighbours } from "./geo";
import { limiter } from "./limit";
import type { CellData } from "./query";

const cache = new Map<string, Promise<CellData | null>>();
const limited = limiter(3);

export function loadCell(hash: string): Promise<CellData | null> {
  let p = cache.get(hash);
  if (!p) {
    p = limited(() => fetch(`/parking/cells/${hash}.json`))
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

/** Which loaded cells to forget: keep the ones in `keep`, then the nearest to the view centre, up to `max` in total. */
export function pickEvictions(loaded: string[], keep: Set<string>, center: [number, number], max: number): string[] {
  if (loaded.length <= max) return [];
  const far = loaded
    .filter((h) => !keep.has(h))
    .map((h) => { const [la, ln] = geohashCenter(h); return { h, d: (la - center[0]) ** 2 + ((ln - center[1]) * Math.cos(center[0] * (Math.PI / 180))) ** 2 }; })
    .sort((a, b) => b.d - a.d);
  return far.slice(0, loaded.length - max).map((x) => x.h);
}

/** The cells just outside the current view (the view grown by half its size), for loading ahead while the map is idle. */
export function cellsAhead(south: number, west: number, north: number, east: number): string[] {
  const h = (north - south) / 2, w = (east - west) / 2;
  return cellsForView(south - h, west - w, north + h, east + w);
}
