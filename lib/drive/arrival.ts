/**
 * "Did you get a spot?" detection, from position samples only (pure, runs on the phone).
 *  - arrived: close to the chosen place
 *  - prompt:  stayed put there for a while (probably parked) -> ask
 *  - left:    drove away again without settling (probably no spot) -> ask too, but as a weaker signal
 * Nothing here is certain; the answer the driver gives is what counts.
 */
export interface Sample { lat: number; lng: number; t: number; acc?: number }
export type ArrivalEvent = { type: "arrived" } | { type: "prompt"; waitedS: number } | { type: "left"; waitedS: number };

export interface ArrivalOptions {
  /** within this distance of the target = arrived */
  arriveM?: number;
  /** moving less than this counts as standing still */
  stayM?: number;
  /** standing still this long = parked */
  dwellMs?: number;
  /** farther than this from the target after arriving = left */
  leaveM?: number;
  /** ignore samples worse than this accuracy (m) */
  maxAcc?: number;
}

const K = 111_320;
export function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const c = Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  return Math.hypot((a.lng - b.lng) * K * c, (a.lat - b.lat) * K);
}

export function createArrival(target: { lat: number; lng: number }, o: ArrivalOptions = {}) {
  const { arriveM = 45, stayM = 30, dwellMs = 120_000, leaveM = 120, maxAcc = 60 } = o;
  let phase: "driving" | "near" | "done" = "driving";
  let arrivedAt = 0;
  let anchor: Sample | null = null;

  return {
    get phase() { return phase; },
    push(s: Sample): ArrivalEvent[] {
      if (phase === "done" || (s.acc !== undefined && s.acc > maxAcc)) return [];
      const d = meters(s, target);
      if (phase === "driving") {
        if (d > arriveM) return [];
        phase = "near";
        arrivedAt = s.t;
        anchor = s;
        return [{ type: "arrived" }];
      }
      // near the target
      if (d > leaveM) {
        phase = "done";
        return [{ type: "left", waitedS: Math.round((s.t - arrivedAt) / 1000) }];
      }
      if (anchor && meters(s, anchor) > stayM) { anchor = s; return []; }
      if (anchor && s.t - anchor.t >= dwellMs) {
        phase = "done";
        return [{ type: "prompt", waitedS: Math.round((s.t - arrivedAt) / 1000) }];
      }
      return [];
    },
  };
}
