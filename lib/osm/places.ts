import { nearestWays, type CellData } from "./query";
import { zoneNotice, type ZoneRow } from "./zonenew";

export interface SavedPlace { id: string; label: string; lat: number; lng: number; /** paid / resident zone there when saved or last acknowledged */ zone: string | null }
export type PlaceAlert = { kind: "now"; zone: string } | { kind: "new" | "soon"; zone: string; date: string };

/** The managed zone on the nearest street that has one, within 60 m. */
export function zoneAt(cells: CellData[], lat: number, lng: number): string | null {
  for (const { way } of nearestWays(cells, lat, lng, 60)) {
    const s = way.s.find((x) => x.z ?? x.oz);
    if (s) return (s.z ?? s.oz)!;
  }
  return null;
}

/** "now": the zone here differs from what the driver last saw. Otherwise the official start date, if it is recent or coming. */
export function placeAlert(place: SavedPlace, zone: string | null, zones: ZoneRow[], todayISO: string): PlaceAlert | null {
  if (!zone) return null;
  if (zone !== place.zone) return { kind: "now", zone };
  const n = zoneNotice(zones, zone, todayISO);
  return n?.kind === "soon" ? { kind: "soon", zone, date: n.date } : null;
}
