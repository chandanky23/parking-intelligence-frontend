import { describe, expect, it } from "vitest";
import { placeAlert, type SavedPlace } from "./places";
import { parseMaxHeight } from "./convert";

const place: SavedPlace = { id: "a", label: "Home", lat: 52.5, lng: 13.4, zone: null };
const zones = [{ no: "99", since: "01.03.2027" }, { no: "58", since: "01.03.2020" }];

describe("saved place alerts", () => {
  it("reports a zone that appeared or changed since saving", () => {
    expect(placeAlert(place, "58", zones, "2026-12-04")).toEqual({ kind: "now", zone: "58" });
    expect(placeAlert({ ...place, zone: "41" }, "58", zones, "2026-12-04")).toEqual({ kind: "now", zone: "58" });
  });
  it("reports an announced start, and nothing when nothing changed", () => {
    expect(placeAlert({ ...place, zone: "99" }, "99", zones, "2026-12-04")).toEqual({ kind: "soon", zone: "99", date: "2027-03-01" });
    expect(placeAlert({ ...place, zone: "58" }, "58", zones, "2026-12-04")).toBeNull();
    expect(placeAlert(place, null, zones, "2026-12-04")).toBeNull();
  });
});

describe("height limits", () => {
  it("reads metres only", () => {
    expect([parseMaxHeight("2"), parseMaxHeight("1,9 m"), parseMaxHeight("2.05m")]).toEqual([2, 1.9, 2.05]);
    for (const v of ["default", "6'6\"", "none", "200", undefined]) expect(parseMaxHeight(v)).toBeUndefined();
  });
});
