"use client";
/** Where the driver parked before. Kept on this device only (a parking history shows where someone lives and works). */
import { createStore, type Spot } from "./store";
import { cellsAround, loadCell } from "@/lib/osm/cells";
import { nearestWays } from "@/lib/osm/query";
import { zoneAt } from "@/lib/osm/places";
import { addVisit, endVisit, patchVisit, type Visit } from "@/lib/history";

const NONE: Visit[] = [];
export const historyStore = createStore<Visit[]>("di.history", NONE);

/** Remember a "Park here". The street name and zone are looked up afterwards; without data the entry stays unnamed. */
export function recordPark(spot: Spot): void {
  historyStore.write(addVisit(historyStore.read(), { id: spot.id, lat: spot.lat, lng: spot.lng, parkedAt: spot.parkedAt, endedAt: null, street: null, zone: null }));
  void (async () => {
    const cells = (await Promise.all(cellsAround(spot.lat, spot.lng).map(loadCell))).filter((c) => c !== null);
    const street = nearestWays(cells, spot.lat, spot.lng, 40).find((w) => w.way.n)?.way.n ?? null;
    historyStore.write(patchVisit(historyStore.read(), spot.id, { street, zone: zoneAt(cells, spot.lat, spot.lng) }));
  })().catch(() => {});
}

export const recordEnd = (id: string) => historyStore.write(endVisit(historyStore.read(), id, new Date().toISOString()));
