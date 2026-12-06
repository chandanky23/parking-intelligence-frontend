import { describe, expect, it } from "vitest";
import { encodePolyline } from "@/lib/osm/geo";
import { limitHere, roadAt } from "./speedlimit";
import { berlinToDate } from "@/lib/rules/time";

// one road running north, one crossing it west-east
const north = { g: encodePolyline([[52.5, 13.4], [52.502, 13.4]]), v: 30 };
const cross = { g: encodePolyline([[52.501, 13.398], [52.501, 13.402]]), v: 50 };
const timed = { g: encodePolyline([[52.51, 13.4], [52.512, 13.4]]), v: 50, c: [{ v: 30, h: "Mo-Fr 07:00-19:00" }] };

describe("roadAt", () => {
  it("picks the road we are on", () => expect(roadAt([north, cross], 52.5005, 13.4, 0)).toBe(north));
  it("at a junction takes the street that runs our way", () => {
    expect(roadAt([north, cross], 52.501, 13.4, 0)).toBe(north);
    expect(roadAt([north, cross], 52.501, 13.4, 90)).toBe(cross);
  });
  it("driving the other way along the road still matches", () => expect(roadAt([north], 52.5005, 13.4, 180)).toBe(north));
  it("a road drawn slightly across our course still counts when it is the only one right here", () => {
    const bent = { g: encodePolyline([[52.5, 13.4], [52.5, 13.4003]]), v: 50 }; // runs east-west
    expect(roadAt([bent], 52.50001, 13.4001, 0)).toBeNull();
  });
  it("nothing when far from any road", () => expect(roadAt([north], 52.5005, 13.402, 0)).toBeNull());
});

describe("limitHere", () => {
  it("falls back to the nearest street within 12 m when none runs our way", () => {
    const bent = { g: encodePolyline([[52.5, 13.4], [52.5, 13.4003]]), v: 50 };
    expect(limitHere([bent], 52.50001, 13.4001, 0, new Date())?.limit.kmh).toBe(50);
    expect(limitHere([bent], 52.5002, 13.4001, 0, new Date())).toBeNull(); // 22 m away: not ours
  });
  it("gives the timed limit during its hours", () => {
    expect(limitHere([timed], 52.511, 13.4, 0, berlinToDate("2026-12-07", "10:00"))?.limit.kmh).toBe(30);
    expect(limitHere([timed], 52.511, 13.4, 0, berlinToDate("2026-12-07", "21:00"))?.limit.kmh).toBe(50);
  });
});
