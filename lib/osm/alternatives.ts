/**
 * "Free or cheaper nearby": from the street cells already on the phone, the closest streets that are free (or cheaper) at the chosen time.
 * Same rules engine as the map colours. A street with no rule mapped is only suggested as a last resort and says so.
 */
import type { DriverProfile } from "@/lib/rules/types";
import { decodePolyline, distanceM } from "./geo";
import { answerSides, distToLine, type CellData } from "./query";
import { classify, type ParkClass } from "./style";

export type AltKind = "free" | "cheaper" | "unmapped";
export interface Alt {
  wayId: string;
  name?: string;
  side: "l" | "r";
  kind: AltKind;
  distM: number;
  /** a point on the street to fly to */
  lat: number;
  lng: number;
  /** cheaper: price per hour here, and at the place you looked at */
  eur?: number;
  ownEur?: number;
  /** free: when it stops being free (ISO), if it does */
  until?: string;
}

export interface AltOptions { radiusM?: number; max?: number }

const cheapest = (eur?: number[]) => (eur?.length ? Math.min(...eur) : undefined);
const NEEDS_HELP = new Set<ParkClass>(["paid", "ban", "residents", "unclear", "none"]);

/** Worth suggesting alternatives? Not when the place itself is already free. */
export const needsAlternatives = (own: ParkClass): boolean => NEEDS_HELP.has(own);

/** Looks within 600 m first; when there is nothing, a bit further (about a 15 minute walk). */
export function findAlternatives(
  cells: CellData[], at: Date, profile: DriverProfile, from: { lat: number; lng: number },
  own: { cls: ParkClass; eur?: number[]; wayId?: string }, o: AltOptions = {},
): Alt[] {
  if (o.radiusM) return search(cells, at, profile, from, own, o);
  return search(cells, at, profile, from, own, { ...o, radiusM: 600 }).filter((a) => a.kind !== "unmapped").length
    ? search(cells, at, profile, from, own, { ...o, radiusM: 600 })
    : search(cells, at, profile, from, own, { ...o, radiusM: 1200 });
}

function search(
  cells: CellData[],
  at: Date,
  profile: DriverProfile,
  from: { lat: number; lng: number },
  own: { cls: ParkClass; eur?: number[]; wayId?: string },
  o: AltOptions = {},
): Alt[] {
  const { radiusM = 600, max = 3 } = o;
  if (!needsAlternatives(own.cls)) return [];
  const ownEur = cheapest(own.eur);
  const seen = new Set<string>();
  const best = new Map<string, Alt>(); // one suggestion per street name and kind: the nearest

  for (const c of cells) {
    for (const w of c.ways) {
      if (seen.has(w.id) || w.id === own.wayId) continue;
      seen.add(w.id);
      const pts = decodePolyline(w.g);
      if (pts.length < 2) continue;
      const { dist } = distToLine(from.lat, from.lng, pts);
      if (dist > radiusM) continue;
      for (const a of answerSides(w, at, profile)) {
        if (a.uncertain || a.weak || !a.verdict) continue;
        const cls = classify(a);
        let kind: AltKind | null = null;
        const eur = cheapest(a.eur);
        if (cls === "free") kind = "free";
        else if (cls === "paid" && eur !== undefined && ownEur !== undefined && eur < ownEur) kind = "cheaper";
        else if (cls === "free_assumed") kind = "unmapped";
        if (!kind) continue;
        // nearest point on the street, to fly to
        let np = pts[0], nd = Infinity;
        for (const p of pts) { const d = distanceM(from.lat, from.lng, p[0], p[1]); if (d < nd) { nd = d; np = p; } }
        const alt: Alt = {
          wayId: w.id, name: w.n, side: a.side, kind, distM: Math.round(dist), lat: np[0], lng: np[1],
          ...(kind === "cheaper" ? { eur, ownEur } : {}),
          ...(kind === "free" && a.verdict.nextChange && a.verdict.nextChange.status !== "allowed" ? { until: a.verdict.nextChange.at } : {}),
        };
        const key = `${w.n ?? w.id}|${kind}`;
        const prev = best.get(key);
        if (!prev || alt.distM < prev.distM) best.set(key, alt);
      }
    }
  }
  const order: Record<AltKind, number> = { free: 0, cheaper: 1, unmapped: 2 };
  const all = [...best.values()].sort((a, b) => order[a.kind] - order[b.kind] || a.distM - b.distM);
  const sure = all.filter((a) => a.kind !== "unmapped");
  // streets with no mapped rule only when nothing better was found, and then just one
  return (sure.length ? sure : all.slice(0, 1)).slice(0, max);
}
