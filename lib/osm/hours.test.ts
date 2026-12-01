import { describe, expect, it } from "vitest";
import { complement, parseConditional, parseHours, toWindows } from "./hours";

const iv = (s: ReturnType<typeof parseHours>, d: "mo" | "su") => s!.days[d];

describe("parseHours", () => {
  it("reads the real Kreuzberg free-times rule", () => {
    const s = parseHours("Mo-Sa 00:00-09:00,22:00-24:00; Su")!;
    expect(iv(s, "mo")).toEqual([[0, 540], [1320, 1440]]);
    expect(iv(s, "su")).toEqual([[0, 1440]]);
    expect(s.ph).toBeNull();
  });
  it("handles day lists, ranges, off and public holidays", () => {
    const s = parseHours("Mo-Fr 09:00-20:00; Sa 09:00-18:00; Su,PH off")!;
    expect(iv(s, "mo")).toEqual([[540, 1200]]);
    expect(s.days.sa).toEqual([[540, 1080]]);
    expect(iv(s, "su")).toEqual([]);
    expect(s.ph).toEqual([]);
  });
  it("later rules override earlier ones and overnight spills into the next day", () => {
    const s = parseHours("Mo-Fr 20:00-06:00; Fr off")!;
    expect(s.days.fr).toEqual([[0, 360]]); // Fr off overrides, but Thursday night still runs into Friday morning
    expect(s.days.tu).toEqual([[0, 360], [1200, 1440]]);
  });
  it("supports 24/7 and rejects what it does not understand", () => {
    expect(parseHours("24/7")!.days.we).toEqual([[0, 1440]]);
    expect(parseHours("sunrise-sunset")).toBeNull();
    expect(parseHours("Mo-Fr 9-20")).toBeNull();
    expect(parseHours("Jan-Mar Mo-Fr 08:00-12:00")).toBeNull();
    expect(parseHours("")).toBeNull();
  });
});

describe("helpers", () => {
  it("complements intervals", () => {
    expect(complement([[0, 540], [1320, 1440]])).toEqual([[540, 1320]]);
    expect(complement([])).toEqual([[0, 1440]]);
    expect(complement([[0, 1440]])).toEqual([]);
  });
  it("groups equal intervals across days into windows", () => {
    const s = parseHours("Mo-Sa 09:00-22:00")!;
    expect(toWindows(s.days)).toEqual([{ days: ["mo", "tu", "we", "th", "fr", "sa"], from: "09:00", to: "22:00" }]);
  });
  it("comma-separated rules (day after a time) parse like semicolons; comma between days does not split", () => {
    const a = parseHours("Mo-Fr 09:00-20:00, Sa 09:00-18:00")!;
    expect(a.days.we).toEqual([[540, 1200]]);
    expect(a.days.sa).toEqual([[540, 1080]]);
    expect(a.days.su).toEqual([]);
    expect(parseHours("Mo,We 10:00-12:00")!.days.we).toEqual([[600, 720]]);
    expect(parseHours("Mo-Fr 06:00-13:00,19:00-20:00")!.days.mo).toEqual([[360, 780], [1140, 1200]]);
  });
  it("splits conditional values", () => {
    expect(parseConditional("no @ (Mo-Sa 00:00-09:00,22:00-24:00; Su)")).toEqual([{ value: "no", cond: "Mo-Sa 00:00-09:00,22:00-24:00; Su" }]);
    expect(parseConditional("no_parking @ (Mo-Fr 07:00-19:00); loading_only @ (Sa 07:00-14:00)")).toHaveLength(2);
    expect(parseConditional("garbage")).toBeNull();
  });
});
