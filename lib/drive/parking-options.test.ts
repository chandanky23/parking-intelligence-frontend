import { describe, expect, it } from "vitest";
import { encodePolyline } from "@/lib/osm/geo";
import type { CellData, SideRec } from "@/lib/osm/query";
import { parkingOptions, relative, topOptions } from "./parking-options";

const at = new Date("2026-12-07T14:00:00Z"); // Monday 15:00 in Berlin
const car = { lat: 52.5, lng: 13.35, heading: 0 }; // driving north
const side = (d: "l" | "r", r: SideRec["r"], extra: Partial<SideRec> = {}): SideRec => ({ d, t: "lane", r, ...extra });
const free: SideRec["r"] = [{ kind: "parking_allowed" }];
const paid: SideRec["r"] = [{ kind: "paid" }];
const way = (id: string, pts: [number, number][], s: SideRec[], n = id) => ({ id, n, g: encodePolyline(pts), s });
const cells = (...ways: ReturnType<typeof way>[]): CellData[] => [{ ways, lots: [], machines: [] }];
const northwards: [number, number][] = [[52.499, 13.35], [52.501, 13.35]];

describe("relative", () => {
  it("is negative to the left and positive to the right, across north", () => {
    expect(relative(350, 20)).toBe(30);
    expect(relative(10, 340)).toBe(-30);
  });
});

describe("parkingOptions", () => {
  it("names the two sides of the street we are on as our left and right", () => {
    const o = parkingOptions(cells(way("a", northwards, [side("l", paid, { eur: [4] }), side("r", free)])), at, {}, car);
    expect(o.map((x) => [x.kind, x.dir])).toEqual([["free", "right"], ["paid", "left"]]);
    expect(o[1].eur).toBe(4);
  });

  it("aims a little ahead on our own street, not at the car itself", () => {
    const o = parkingOptions(cells(way("a", northwards, [side("r", free)])), at, {}, car);
    expect(o[0].lat).toBeGreaterThan(car.lat);
    expect(o[0].distM).toBeGreaterThan(30);
    expect(o[0].distM).toBeLessThan(50);
  });

  it("carries on into the next piece of the same street", () => {
    const ending = way("a", [[52.499, 13.35], [52.50003, 13.35]], [side("r", free)], "Weg");
    const next = way("b", [[52.50003, 13.35], [52.501, 13.35]], [side("r", free)], "Weg");
    const o = parkingOptions(cells(ending, next), at, {}, car);
    expect(o).toHaveLength(1);
    expect(o[0]).toMatchObject({ wayId: "b", dir: "right" });
    expect(o[0].distM).toBeGreaterThan(30);
  });

  it("swaps the sides when the street is drawn against our direction", () => {
    const o = parkingOptions(cells(way("a", [...northwards].reverse(), [side("r", free)])), at, {}, car);
    expect(o[0].dir).toBe("left");
  });

  it("never offers assumed, banned, residents-only or disputed sides", () => {
    const o = parkingOptions(cells(way("a", northwards, [
      side("l", []), side("r", [{ kind: "no_stopping" }]),
    ]), way("b", [[52.5005, 13.3505], [52.5005, 13.351]], [side("l", [{ kind: "residents_only", permitZone: "1" }]), side("r", free, { x: 1 })])), at, {}, car);
    expect(o).toEqual([]);
  });

  it("says when free parking ends", () => {
    const later: SideRec["r"] = [{ kind: "paid", when: [{ days: ["mo", "tu", "we", "th", "fr"], from: "18:00", to: "22:00" }] }];
    const o = parkingOptions(cells(way("a", northwards, [side("r", later)])), at, {}, car);
    expect(o[0].kind).toBe("until");
    expect(o[0].changesAt).toBeDefined();
  });

  it("leaves out streets behind the car and far away", () => {
    const behind = way("b", [[52.4985, 13.3504], [52.4985, 13.351]], [side("r", free)]);
    const far = way("f", [[52.51, 13.35], [52.511, 13.35]], [side("r", free)]);
    expect(parkingOptions(cells(behind, far), at, {}, car)).toEqual([]);
  });

  it("puts one of each kind first in the three rows", () => {
    const ahead = way("c", [[52.501, 13.3495], [52.501, 13.3505]], [side("r", free)]);
    const o = parkingOptions(cells(way("a", northwards, [side("l", paid), side("r", free)]), ahead), at, {}, car);
    expect(topOptions(o).map((x) => x.kind)).toEqual(["free", "paid", "free"]);
  });
});
