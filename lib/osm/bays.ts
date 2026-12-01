/**
 * Special parking bays from OpenStreetMap tags: disabled bays and EV charging. Only what the tags state is kept.
 * Loading zones and car-sharing bays are not mapped often enough in Berlin to be shown (see PLAN.md).
 */
export type BayKind = "disabled" | "ev";
export interface BayInfo { kind: BayKind; count?: number }

/** Only publicly usable places: unset access means "open", private/customers/permit bays are not for a passing driver. */
const PUBLIC = new Set(["yes", "permissive", "destination"]);
const isPublic = (v: string | undefined) => v === undefined || PUBLIC.has(v.trim().toLowerCase());

/** A positive whole number up to 999, else undefined (so "many", "0", "-3", "1e9" are all ignored). */
export function parseCount(v: string | undefined): number | undefined {
  if (v === undefined || !/^\s*\d{1,3}\s*$/.test(v)) return undefined;
  const n = Number(v);
  return n > 0 ? n : undefined;
}

/** Tags of an amenity=parking / parking_space / charging_station feature → the special bays it stands for (usually 0 or 1). */
export function convertBay(tags: Record<string, string>): BayInfo[] {
  const amenity = tags.amenity;
  if (amenity !== "parking" && amenity !== "parking_space" && amenity !== "charging_station") return [];
  if (!isPublic(tags.access)) return [];
  const out: BayInfo[] = [];
  const kinds = (tags.parking_space ?? "").split(";").map((s) => s.trim().toLowerCase());
  const total = parseCount(tags.capacity);

  if (amenity === "charging_station") return [{ kind: "ev", ...(total ? { count: total } : {}) }];

  const dis = (tags.disabled ?? "").toLowerCase();
  const disabledPublic = dis !== "private" && dis !== "customers" && dis !== "no";
  if (disabledPublic) {
    if (kinds.includes("disabled") || (amenity === "parking_space" && dis === "designated")) {
      const n = parseCount(tags["capacity:disabled"]) ?? total;
      out.push({ kind: "disabled", ...(n ? { count: n } : {}) });
    } else if (amenity === "parking") {
      // a car park that says how many disabled bays it has; capacity:disabled=0 or a bad number means none
      const n = parseCount(tags["capacity:disabled"]);
      if (n) out.push({ kind: "disabled", count: n });
    }
  }
  if (kinds.includes("charging")) {
    const n = parseCount(tags["capacity:charging"]) ?? total;
    out.push({ kind: "ev", ...(n ? { count: n } : {}) });
  } else if (amenity === "parking") {
    const n = parseCount(tags["capacity:charging"]);
    if (n) out.push({ kind: "ev", count: n });
  }
  return out;
}
