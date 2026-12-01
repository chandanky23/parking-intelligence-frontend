import { describe, expect, it } from "vitest";
import { classify, lotFeatures, streetFeatures } from "./style";
import { encodePolyline } from "./geo";
import { berlinToDate as at } from "@/lib/rules/time";
import type { CellData } from "./query";

const g = encodePolyline([[52.5, 13.4], [52.501, 13.4]]);
const paid = [{ kind: "paid" as const, when: [{ days: ["mo", "tu", "we", "th", "fr", "sa"] as never, from: "09:00", to: "22:00" }] }];
const cell: CellData = {
  ways: [{ id: "w1", g, s: [
    { d: "l", t: "lane", r: paid },
    { d: "r", t: "lane", r: [{ kind: "no_stopping" }] },
  ] }, { id: "w2", g, s: [{ d: "l", t: "none", r: [] }, { d: "r", t: "lane", r: [{ kind: "residents_only", permitZone: "12" }] }] }],
  lots: [{ id: "l1", k: "garage", t: "multi-storey", n: "Garage", c: 300, g, r: [] }],
  machines: [],
};

describe("map colours", () => {
  it("colours each street side by what applies at that moment", () => {
    const noon = streetFeatures([cell, cell], at("2026-12-01", "12:00")); // same cell twice = drawn once
    expect(noon).toHaveLength(4);
    const by = (id: string, d: string, list = noon) => list.find((f) => f.properties.id === id && f.properties.d === d)!.properties.c;
    expect(by("w1", "l")).toBe("paid");
    expect(by("w1", "r")).toBe("ban");
    expect(by("w2", "l")).toBe("none");
    expect(by("w2", "r")).toBe("residents");
    const night = streetFeatures([cell], at("2026-12-01", "23:00"));
    expect(by("w1", "l", night)).toBe("free"); // free after 22:00
  });
  it("uses [lng, lat] coordinates and marks uncertain sides", () => {
    const f = streetFeatures([{ ...cell, ways: [{ id: "w9", g, s: [{ d: "l", t: "lane", x: 1, r: [] }] }] }], at("2026-12-01", "12:00"))[0];
    expect(f.geometry.coordinates[0]).toEqual([13.4, 52.5]);
    expect(f.properties.chk).toBe(1);
    expect(f.properties.c).toBe("free_assumed");
  });
  it("classify handles unclear verdicts", () => {
    expect(classify({ side: "l", type: "separate", verdict: null, assumedFree: false, uncertain: false, regs: [], rec: { d: "l", t: "separate", r: [] } })).toBe("unclear");
  });
  it("lists garages as points", () => {
    const l = lotFeatures([cell]);
    expect(l).toHaveLength(1);
    expect(l[0].properties.cap).toBe(300);
  });
});
