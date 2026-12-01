import { describe, expect, it } from "vitest";
import { isInformative, sideTimeline, summarize, wayTimelines } from "./timeline";
import type { WayRec } from "./query";

const MO_SA = ["mo", "tu", "we", "th", "fr", "sa"] as never;
const mk = (t: string, r: unknown[]): WayRec => ({ id: "w", g: "", s: [{ d: "l", t, r: r as never }] });
const paid = mk("lane", [{ kind: "paid", when: [{ days: MO_SA, from: "09:00", to: "22:00" }] }]);
const tiles = (segs: { from: number; to: number }[]) => {
  expect(segs[0].from).toBe(0);
  expect(segs[segs.length - 1].to).toBe(1440);
  for (let i = 1; i < segs.length; i++) expect(segs[i].from).toBe(segs[i - 1].to);
};

describe("sideTimeline", () => {
  it("paid Mo-Sa 9-22 on a Tuesday", () => {
    expect(sideTimeline(paid, "l", "2026-12-01")).toEqual([
      { from: 0, to: 540, cls: "free" }, { from: 540, to: 1320, cls: "paid" }, { from: 1320, to: 1440, cls: "free" },
    ]);
  });
  it("same street on a Sunday is free all day", () => {
    expect(sideTimeline(paid, "l", "2026-12-06")).toEqual([{ from: 0, to: 1440, cls: "free" }]);
  });
  it("all-day no_stopping is one ban segment", () => {
    expect(sideTimeline(mk("lane", [{ kind: "no_stopping" }]), "l", "2026-12-01")).toEqual([{ from: 0, to: 1440, cls: "ban" }]);
  });
  it("type none is one none segment", () => {
    const segs = sideTimeline(mk("none", []), "l", "2026-12-01");
    expect(segs).toEqual([{ from: 0, to: 1440, cls: "none" }]);
    expect(isInformative(segs)).toBe(false);
    expect(isInformative(sideTimeline(paid, "l", "2026-12-01"))).toBe(true);
  });
  it("still tiles the day on DST changes", () => {
    for (const d of ["2027-03-28", "2026-10-25"]) tiles(wayTimelines(paid, d).l);
  });
  it("summarises in words", () => {
    const segs = sideTimeline(paid, "l", "2026-12-01");
    expect(summarize(segs, "Today", (c) => (c === "paid" ? "paid" : "free"), "otherwise", "all day")).toBe("Today: paid 09:00-22:00, otherwise free");
    expect(summarize(segs, "Heute", (c) => (c === "paid" ? "Gebühr" : "frei"), "sonst", "ganztägig")).toBe("Heute: Gebühr 09:00-22:00, sonst frei");
    expect(summarize(sideTimeline(paid, "l", "2026-12-06"), "Today", () => "free", "otherwise", "all day")).toBe("Today: free all day");
  });
});

describe("i18n legendWord", () => {
  it("has plain words without legend wording for every class in both languages", async () => {
    const { default: de } = await import("@/lib/i18n/de");
    const { default: en } = await import("@/lib/i18n/en");
    for (const d of [de.nearby, en.nearby]) {
      expect(Object.keys(d.legendWord).sort()).toEqual(Object.keys(d.legend).sort());
      for (const w of Object.values(d.legendWord)) expect(w).not.toMatch(/\/ (conditions|Bedingungen)/);
    }
  });
});
