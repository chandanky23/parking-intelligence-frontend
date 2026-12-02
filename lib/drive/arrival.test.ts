import { describe, expect, it } from "vitest";
import { createArrival, meters, type Sample } from "./arrival";

const target = { lat: 52.5, lng: 13.4 };
const at = (dLat: number, t: number, acc = 10): Sample => ({ lat: 52.5 + dLat, lng: 13.4, t, acc });
// 0.0001 deg lat ~ 11 m
const far = 0.01; // ~1.1 km

describe("arrival", () => {
  it("measures metres", () => {
    expect(meters(target, { lat: 52.5001, lng: 13.4 })).toBeGreaterThan(10);
    expect(meters(target, { lat: 52.5001, lng: 13.4 })).toBeLessThan(12);
  });

  it("stays quiet while driving towards the target", () => {
    const a = createArrival(target);
    expect(a.push(at(far, 0))).toEqual([]);
    expect(a.push(at(far / 2, 10_000))).toEqual([]);
    expect(a.phase).toBe("driving");
  });

  it("says arrived once, then asks after standing still", () => {
    const a = createArrival(target);
    expect(a.push(at(0.0002, 0))).toEqual([{ type: "arrived" }]); // ~22 m
    expect(a.push(at(0.0002, 30_000))).toEqual([]);
    expect(a.push(at(0.00021, 119_000))).toEqual([]);
    expect(a.push(at(0.0002, 125_000))).toEqual([{ type: "prompt", waitedS: 125 }]);
    expect(a.push(at(0.0002, 400_000))).toEqual([]); // finished: nothing more
  });

  it("does not ask while still circling for a spot (moving around)", () => {
    const a = createArrival(target);
    a.push(at(0.0002, 0));
    expect(a.push(at(0.0006, 60_000))).toEqual([]); // ~66 m from the first point, still near the target
    expect(a.push(at(0.0002, 150_000))).toEqual([]); // anchor was reset, the wait starts again
    expect(a.push(at(0.0002, 275_000))).toEqual([{ type: "prompt", waitedS: 275 }]);
  });

  it("reports leaving without settling", () => {
    const a = createArrival(target);
    a.push(at(0.0002, 0));
    expect(a.push(at(0.003, 50_000))).toEqual([{ type: "left", waitedS: 50 }]);
    expect(a.phase).toBe("done");
  });

  it("ignores poor GPS fixes", () => {
    const a = createArrival(target);
    expect(a.push(at(0.0001, 0, 500))).toEqual([]);
    expect(a.phase).toBe("driving");
  });
});
