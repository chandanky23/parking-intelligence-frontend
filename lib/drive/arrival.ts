/**
 * "Did you get a spot?" detection, from position samples only (pure, runs on the phone).
 *  - arrived: close to the chosen place
 *  - prompt:  probably parked (stood still there for a while, or got out and walked away) -> ask now
 *  - left:    drove away again without settling (probably no spot) -> do NOT ask now (the driver is driving), ask later
 * Speed tells walking from driving: a walker is about 1-2 m/s, a car is above ~4 m/s (14 km/h).
 * Nothing here is certain; the answer the driver gives is what counts.
 */
export interface Sample { lat: number; lng: number; t: number; acc?: number; /** m/s from the GPS, when it has one */ speed?: number | null }
export type ArrivalEvent =
  | { type: "arrived" }
  | { type: "prompt"; waitedS: number; how: "stayed" | "walked" }
  | { type: "left"; waitedS: number };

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
  /** at or above this speed (m/s) it is a vehicle */
  driveMps?: number;
  /** walking this long, this far from where the car last moved fast = got out and walked off */
  walkMs?: number;
  walkM?: number;
}

const K = 111_320;
export function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const c = Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  return Math.hypot((a.lng - b.lng) * K * c, (a.lat - b.lat) * K);
}

const WALK_MIN = 0.5, WALK_MAX = 2.8;

export function createArrival(target: { lat: number; lng: number }, o: ArrivalOptions = {}) {
  const { arriveM = 45, stayM = 30, dwellMs = 120_000, leaveM = 120, maxAcc = 60, driveMps = 4, walkMs = 20_000, walkM = 40 } = o;
  let phase: "driving" | "near" | "done" = "driving";
  let arrivedAt = 0;
  let anchor: Sample | null = null; // where the stand-still wait started
  let prev: Sample | null = null;
  let lastFast: Sample | null = null; // where the vehicle last moved fast
  let walkSince: number | null = null;

  const speedOf = (s: Sample): number => {
    if (typeof s.speed === "number" && Number.isFinite(s.speed) && s.speed >= 0) return s.speed;
    if (!prev || s.t <= prev.t) return 0;
    return meters(prev, s) / ((s.t - prev.t) / 1000);
  };

  return {
    get phase() { return phase; },
    push(s: Sample): ArrivalEvent[] {
      if (phase === "done" || (s.acc !== undefined && s.acc > maxAcc)) return [];
      const v = speedOf(s);
      const before = prev;
      prev = s;
      const d = meters(s, target);
      if (phase === "driving") {
        if (d > arriveM) return [];
        phase = "near";
        arrivedAt = s.t;
        anchor = s;
        lastFast = s;
        walkSince = null;
        return [{ type: "arrived" }];
      }
      const waitedS = Math.round((s.t - arrivedAt) / 1000);

      if (v >= driveMps) {
        lastFast = s;
        walkSince = null;
        if (d > leaveM) { phase = "done"; return [{ type: "left", waitedS }]; }
      } else if (v >= WALK_MIN && v <= WALK_MAX && before) {
        walkSince ??= s.t;
        if (lastFast && s.t - walkSince >= walkMs && meters(s, lastFast) >= walkM) { phase = "done"; return [{ type: "prompt", waitedS, how: "walked" }]; }
      } else walkSince = null;

      if (d > leaveM && v < driveMps) { phase = "done"; return [{ type: "prompt", waitedS, how: "walked" }]; } // far away, but not in a car
      if (anchor && meters(s, anchor) > stayM) { anchor = s; return []; }
      if (anchor && s.t - anchor.t >= dwellMs) { phase = "done"; return [{ type: "prompt", waitedS, how: "stayed" }]; }
      return [];
    },
  };
}
