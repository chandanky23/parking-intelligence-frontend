import { describe, expect, it } from "vitest";
import { bothSides, merge, parkingAhead } from "./ahead";
import type { Line } from "@/lib/osm/style";

// a route running north along lng 13.4 from lat 52.5; 0.001 deg lat ~ 111 m
const route: [number, number][] = [[13.4, 52.5], [13.4, 52.504]];
const line = (a: number, b: number, d: "l" | "r", c: string, lng = 13.4, chk = 0): Line => ({
  type: "Feature", geometry: { type: "LineString", coordinates: [[lng, a], [lng, b]] }, properties: { id: "w", k: `w${a}${d}`, d, c, chk },
});
const at = { lat: 52.5, lng: 13.4 };

describe("parkingAhead", () => {
  it("finds a stretch ahead with its distance and side", () => {
    const r = parkingAhead([line(52.5015, 52.5025, "r", "free")], route, at);
    expect(r).toHaveLength(1);
    expect(r[0].side).toBe("right");
    expect(r[0].distM).toBeGreaterThan(150);
    expect(r[0].distM).toBeLessThan(180);
  });
  it("flips the side when the way is drawn against the route", () => {
    const r = parkingAhead([line(52.5025, 52.5015, "r", "paid")], route, at);
    expect(r[0].side).toBe("left");
  });
  it("ignores bans, unclear, to-be-checked, streets behind, far away and beside other roads", () => {
    const ls = [line(52.5015, 52.5025, "r", "ban"), line(52.5015, 52.5025, "r", "unclear"), line(52.5015, 52.5025, "r", "free", 13.4, 1), line(52.5015, 52.5025, "r", "free", 13.41)];
    expect(parkingAhead(ls, route, { lat: 52.503, lng: 13.4 })).toEqual([]);
    expect(parkingAhead(ls, route, at)).toEqual([]);
    expect(parkingAhead([line(52.5035, 52.5039, "r", "free")], route, at)).toEqual([]); // beyond reach
  });
  it("says 0 m when you are on the stretch", () => {
    const r = parkingAhead([line(52.4995, 52.502, "r", "free")], route, at);
    expect(r[0].distM).toBe(0);
  });
  it("merges pieces of the same street", () => {
    const m = merge([{ cls: "free", side: "right", distM: 100, lengthM: 40, key: "a" }, { cls: "free", side: "right", distM: 145, lengthM: 30, key: "b" }, { cls: "paid", side: "left", distM: 150, lengthM: 30, key: "c" }]);
    expect(m).toHaveLength(2);
    expect(m[0].lengthM).toBe(75);
  });
  it("joins the same kind on both sides at about the same place", () => {
    const r = bothSides([
      { cls: "free", side: "right", distM: 130, lengthM: 40, key: "a" },
      { cls: "free", side: "left", distM: 140, lengthM: 60, key: "b" },
      { cls: "paid", side: "left", distM: 135, lengthM: 30, key: "c" },
      { cls: "free", side: "left", distM: 400, lengthM: 30, key: "d" },
    ]);
    expect(r.map((x) => `${x.cls}:${x.side}:${x.distM}`)).toEqual(["free:both:130", "paid:left:135", "free:left:400"]);
  });
});
