import { describe, expect, it } from "vitest";
import { costRows } from "./fees";
import { holidayNotice } from "./holiday";

describe("cost check", () => {
  const by = (eur: number, min: number) => Object.fromEntries(costRows(eur, min).map((r) => [r.id, [r.lo, r.hi]]));
  it("adds each published fee to the parking price", () => {
    expect(by(4, 60)).toEqual({ machine: [4, 4], parkster: [4, 4], parksterExpress: [4.5, 4.5], parco: [4.42, 4.42], easypark: [4, 4.6] });
  });
  it("uses EasyPark's published minimum as the upper limit for small amounts", () => {
    expect(by(2, 30).easypark).toEqual([1, 1.55]);
  });
});

describe("holiday banner", () => {
  it("names the holiday in both languages and stays quiet on normal days", () => {
    expect(holidayNotice("2026-12-25", "en")).toContain("Christmas Day");
    expect(holidayNotice("2026-12-25", "de")).toContain("1. Weihnachtstag");
    expect(holidayNotice("2026-12-24", "en")).toBeNull();
  });
});
