import { describe, expect, it } from "vitest";
import { convertBay, parseCount } from "./bays";
import { distanceM } from "./geo";
import { nearestBays, type CellData } from "./query";
import { bayFeatures } from "./style";

describe("parseCount", () => {
  it("accepts small positive whole numbers only", () => {
    expect(parseCount("4")).toBe(4);
    expect(parseCount(" 12 ")).toBe(12);
    for (const bad of ["0", "-2", "many", "2.5", "1e3", "", "1000", undefined]) expect(parseCount(bad)).toBeUndefined();
  });
});

describe("convertBay", () => {
  it("reads single bays", () => {
    expect(convertBay({ amenity: "parking_space", parking_space: "disabled" })).toEqual([{ kind: "disabled" }]);
    expect(convertBay({ amenity: "parking_space", parking_space: "charging", capacity: "2" })).toEqual([{ kind: "ev", count: 2 }]);
    expect(convertBay({ amenity: "parking_space", disabled: "designated" })).toEqual([{ kind: "disabled" }]);
  });
  it("reads counts from car parks", () => {
    expect(convertBay({ amenity: "parking", capacity: "80", "capacity:disabled": "3", "capacity:charging": "4" })).toEqual([
      { kind: "disabled", count: 3 },
      { kind: "ev", count: 4 },
    ]);
  });
  it("capacity:disabled=0 and bad numbers mean no bay", () => {
    expect(convertBay({ amenity: "parking", "capacity:disabled": "0" })).toEqual([]);
    expect(convertBay({ amenity: "parking", "capacity:disabled": "yes", "capacity:charging": "-1" })).toEqual([]);
  });
  it("ignores a bad capacity on an explicit bay but keeps the bay", () => {
    expect(convertBay({ amenity: "parking_space", parking_space: "disabled", capacity: "lots" })).toEqual([{ kind: "disabled" }]);
  });
  it("drops private and customer-only places", () => {
    expect(convertBay({ amenity: "parking_space", parking_space: "disabled", access: "private" })).toEqual([]);
    expect(convertBay({ amenity: "parking", "capacity:disabled": "2", disabled: "private" })).toEqual([]);
    expect(convertBay({ amenity: "charging_station", access: "customers" })).toEqual([]);
    expect(convertBay({ amenity: "charging_station", access: "yes", capacity: "6" })).toEqual([{ kind: "ev", count: 6 }]);
  });
  it("handles combined values and ignores unrelated features", () => {
    expect(convertBay({ amenity: "parking_space", parking_space: "disabled;charging" })).toEqual([{ kind: "disabled" }, { kind: "ev" }]);
    expect(convertBay({ amenity: "parking_space", parking_space: "normal" })).toEqual([]);
    expect(convertBay({ amenity: "parking_space", parking_space: "hgv" })).toEqual([]);
    expect(convertBay({ amenity: "cafe" })).toEqual([]);
  });
});

const cell = (bays: CellData["bays"]): CellData => ({ ways: [], lots: [], machines: [], bays });

describe("bays on the map", () => {
  const a = { id: "n1", k: "d" as const, p: [52.5, 13.4] as [number, number], c: 2 };
  const b = { id: "n2", k: "e" as const, p: [52.50005, 13.4] as [number, number] };
  it("turns cells into points once per id (lng, lat)", () => {
    const f = bayFeatures([cell([a, b]), cell([a]), { ways: [], lots: [], machines: [] }]);
    expect(f).toHaveLength(2);
    expect(f[0].geometry.coordinates).toEqual([13.4, 52.5]);
    expect(f[0].properties).toMatchObject({ id: "n1", k: "d", c: 2 });
  });
  it("finds the nearest bay within the limit", () => {
    const near = nearestBays([cell([a, b])], 52.50004, 13.4, 25);
    expect(near.map((n) => n.bay.id)).toEqual(["n2", "n1"]);
    expect(near[0].distM).toBeLessThan(distanceM(52.50004, 13.4, 52.5, 13.4));
    expect(nearestBays([cell([a])], 52.51, 13.4, 25)).toEqual([]);
  });
});
