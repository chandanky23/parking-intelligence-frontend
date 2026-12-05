import { describe, expect, it } from "vitest";
import { createArrival, meters, type Sample } from "./arrival";

const target = { lat: 52.5, lng: 13.4 };
const at = (dLat: number, t: number, extra: Partial<Sample> = {}): Sample => ({ lat: 52.5 + dLat, lng: 13.4, t, acc: 10, ...extra });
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
    expect(a.push(at(0.0002, 125_000))).toEqual([{ type: "prompt", waitedS: 125, how: "stayed" }]);
    expect(a.push(at(0.0002, 400_000))).toEqual([]); // finished: nothing more
  });

  it("does not ask while still circling for a spot (moving around)", () => {
    const a = createArrival(target);
    a.push(at(0.0002, 0));
    expect(a.push(at(0.0006, 60_000))).toEqual([]);
    expect(a.push(at(0.0002, 150_000))).toEqual([]);
    expect(a.push(at(0.0002, 275_000))).toEqual([{ type: "prompt", waitedS: 275, how: "stayed" }]);
  });

  it("a car driving away is 'left' (ask later, not now)", () => {
    const a = createArrival(target);
    a.push(at(0.0002, 0));
    // 0.003 deg = ~330 m in 20 s = ~16 m/s
    expect(a.push(at(0.003, 20_000))).toEqual([{ type: "left", waitedS: 20 }]);
    expect(a.phase).toBe("done");
  });

  it("someone who parks fast and walks away is asked within a minute, not treated as a drive-away", () => {
    const a = createArrival(target);
    a.push(at(0.0002, 0));
    a.push(at(0.0003, 5_000, { speed: 5 })); // the car, still rolling
    // then walking away at ~1.4 m/s: 0.00006 deg ~ 6.7 m per 5 s
    let ev: ReturnType<typeof a.push> = [];
    let t = 5_000, lat = 0.0003;
    for (let i = 0; i < 12 && ev.length === 0; i++) { t += 5_000; lat += 0.00006; ev = a.push(at(lat, t, { speed: 1.4 })); }
    expect(ev).toEqual([expect.objectContaining({ type: "prompt", how: "walked" })]);
    expect(t).toBeLessThan(65_000);
  });

  it("a slow crawl in traffic far from the target never counts as a drive-away either", () => {
    const a = createArrival(target);
    a.push(at(0.0002, 0));
    // 0.0015 deg = 165 m away within 60 s = 2.7 m/s: slower than a car
    expect(a.push(at(0.0015, 60_000))).toEqual([expect.objectContaining({ type: "prompt", how: "walked" })]);
  });

  it("uses the GPS speed when it has one", () => {
    const a = createArrival(target);
    a.push(at(0.0002, 0));
    expect(a.push(at(0.002, 4_000, { speed: 9 }))).toEqual([{ type: "left", waitedS: 4 }]);
  });

  it("ignores poor GPS fixes", () => {
    const a = createArrival(target);
    expect(a.push(at(0.0001, 0, { acc: 500 }))).toEqual([]);
    expect(a.phase).toBe("driving");
  });
});

describe("arrival at a chosen spot", () => {
  const spot = { lat: 52.5, lng: 13.4 };
  const north = (m: number, t: number) => ({ lat: 52.5 + m / 111_320, lng: 13.4, t, speed: 5 });
  it("a spot 40 m ahead is not reached until the car gets there", () => {
    const a = createArrival(spot, { arriveM: 20 });
    expect(a.push(north(40, 0))).toEqual([]);
    expect(a.push(north(15, 5000))).toEqual([{ type: "arrived" }]);
  });
});
