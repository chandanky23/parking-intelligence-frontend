import { describe, expect, it } from "vitest";
import { convertSpeed, limitAt, parseSpeed, timedCaption } from "./speed";
import { berlinToDate } from "@/lib/rules/time";

describe("parseSpeed", () => {
  it("reads numbers and German zone codes", () => {
    expect(parseSpeed("30")).toBe(30);
    expect(parseSpeed("DE:zone30")).toBe(30);
    expect(parseSpeed("DE:urban")).toBe(50);
    expect(parseSpeed("walk")).toBe(7);
  });
  it("refuses what it cannot show", () => {
    for (const v of ["none", "signals", "30 mph", "", undefined, "300", "2"]) expect(parseSpeed(v)).toBeNull();
  });
});

describe("convertSpeed / limitAt", () => {
  const rec = convertSpeed({ maxspeed: "50", "maxspeed:conditional": "30 @ (Mo-Fr 07:00-19:00)" })!;
  it("keeps plain and timed limits", () => {
    expect(rec.v).toBe(50);
    expect(rec.c).toEqual([{ v: 30, h: "Mo-Fr 07:00-19:00" }]);
  });
  it("applies the timed limit only inside its hours", () => {
    const mon10 = berlinToDate("2026-12-07", "10:00"); // a Monday
    const mon20 = berlinToDate("2026-12-07", "20:00");
    const sat10 = berlinToDate("2026-12-05", "10:00");
    expect(limitAt(rec, mon10)).toEqual({ kmh: 30, timed: true, hasTimed: true });
    expect(limitAt(rec, mon20)).toEqual({ kmh: 50, timed: false, hasTimed: true });
    expect(limitAt(rec, sat10)?.kmh).toBe(50);
  });
  it("has nothing for untagged streets and unreadable rules", () => {
    expect(convertSpeed({ highway: "residential" })).toBeNull();
    expect(convertSpeed({ "maxspeed:conditional": "30 @ (wet)" })).toBeNull();
    expect(limitAt({ v: 0 }, new Date())).toBeNull();
  });
  it("only a timed limit: unknown outside its hours", () => {
    const r = convertSpeed({ "maxspeed:conditional": "30 @ (Mo-Fr 07:00-19:00)" })!;
    expect(limitAt(r, berlinToDate("2026-12-07", "22:00"))).toBeNull();
  });
  it("short caption", () => expect(timedCaption(rec)).toBe("Mo–Fr 7–19"));
});
