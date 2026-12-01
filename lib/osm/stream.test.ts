import { describe, expect, it } from "vitest";
import { StreetCells, WayLineCache, isEmptyDiff } from "./stream";
import { encodePolyline } from "./geo";
import { pickEvictions, cellsAhead } from "./cells";
import { limiter } from "./limit";
import { berlinToDate as at } from "@/lib/rules/time";
import type { Line } from "./style";
import type { WayRec } from "./query";

const line = (k: string, c = "free", chk = 0): Line => ({ type: "Feature", geometry: { type: "LineString", coordinates: [[13.4, 52.5], [13.4, 52.51]] }, properties: { id: k, k, d: "l", c, chk } });

describe("StreetCells diff", () => {
  it("adds a new cell's lines once, then nothing changes", () => {
    const s = new StreetCells();
    expect(s.diffCell("a", [line("w1l"), line("w1r")]).add).toHaveLength(2);
    expect(isEmptyDiff(s.diffCell("a", [line("w1l"), line("w1r")]))).toBe(true);
  });
  it("only updates the colour of a line whose class changed", () => {
    const s = new StreetCells();
    s.diffCell("a", [line("w1l", "free"), line("w2l", "paid")]);
    const d = s.diffCell("a", [line("w1l", "free"), line("w2l", "free")]);
    expect(d.add).toHaveLength(0);
    expect(d.update).toEqual([{ id: "w2l", c: "free", chk: 0 }]);
  });
  it("draws a way shared by two cells once, and restores it when the owner goes", () => {
    const s = new StreetCells();
    expect(s.diffCell("a", [line("w1l")]).add).toHaveLength(1);
    expect(s.diffCell("b", [line("w1l"), line("w9l")]).add.map((l) => l.properties.k)).toEqual(["w9l"]);
    expect(s.dropCell("a")).toEqual(["w1l"]);
    expect(s.diffCell("b", [line("w1l"), line("w9l")]).add.map((l) => l.properties.k)).toEqual(["w1l"]);
  });
  it("removes lines that disappeared from a cell", () => {
    const s = new StreetCells();
    s.diffCell("a", [line("w1l"), line("w2l")]);
    expect(s.diffCell("a", [line("w1l")]).remove).toEqual(["w2l"]);
  });
});

describe("WayLineCache", () => {
  const g = encodePolyline([[52.5, 13.4], [52.501, 13.4]]);
  const w: WayRec = { id: "w1", g, s: [{ d: "l", t: "lane", r: [] }] };
  it("evaluates a way once per moment in time", () => {
    const prof = {}, c = new WayLineCache(), t = at("2026-12-01", "12:00");
    const a = c.get(w, t, prof);
    expect(c.get(w, t, prof)).toBe(a);
    expect(c.get(w, at("2026-12-01", "12:01"), prof)).not.toBe(a);
    expect(a[0].properties.k).toBe("w1l");
  });
});

describe("eviction and look-ahead", () => {
  it("keeps what is needed and drops the cells farthest from the view", () => {
    const loaded = ["u336yp", "u336zp", "u33dbp", "u337b0", "u33db0"];
    expect(pickEvictions(loaded, new Set(), [52.5, 13.4], 10)).toEqual([]);
    const out = pickEvictions(loaded, new Set(["u33db0"]), [52.5, 13.4], 3);
    expect(out).toHaveLength(2);
    expect(out).not.toContain("u33db0");
  });
  it("looks ahead at more cells than the view needs, never fewer", () => {
    expect(cellsAhead(52.49, 13.4, 52.51, 13.45).length).toBeGreaterThanOrEqual(1);
  });
});

describe("limiter", () => {
  it("never runs more than n jobs at once and keeps order", async () => {
    const run = limiter(2);
    let live = 0, peak = 0;
    const order: number[] = [];
    const job = (i: number) => run(async () => { live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, 5)); live--; order.push(i); return i; });
    expect(await Promise.all([0, 1, 2, 3, 4].map(job))).toEqual([0, 1, 2, 3, 4]);
    expect(peak).toBe(2);
  });
  it("lets later jobs run after a failure", async () => {
    const run = limiter(1);
    await expect(run(async () => { throw new Error("x"); })).rejects.toThrow();
    expect(await run(async () => 7)).toBe(7);
  });
});

describe("incremental recolouring with the weak-evidence classes", () => {
  it("a loading zone that is red inside its hours and unclear (not free) outside them follows the time through the diff", () => {
    const g = encodePolyline([[52.5, 13.4], [52.51, 13.4]]);
    const w: WayRec = { id: "w7", g, s: [{ d: "l", t: "lane", r: [{ kind: "loading_only", when: [{ days: ["mo", "tu", "we", "th", "fr"], from: "08:00", to: "16:00" }] }], x: 2, ro: [{ days: ["mo", "tu", "we", "th", "fr"], from: "09:00", to: "20:00" }] }] };
    const cache = new WayLineCache(), cells = new StreetCells();
    const cls = (h: string) => cache.get(w, at("2026-12-02", h), {})[0].properties.c;
    expect(cls("10:00")).toBe("ban");
    expect(cls("17:00")).toBe("paid");
    expect(cls("21:00")).toBe("unclear"); // sources disagree: never a confident green
    cells.diffCell("a", cache.get(w, at("2026-12-02", "10:00"), {}));
    expect(cells.diffCell("a", cache.get(w, at("2026-12-02", "17:00"), {})).update).toEqual([{ id: "w7l", c: "paid", chk: 1 }]);
  });
  it("private parking and an untimed loading zone with conflict are drawn unclear all day", () => {
    const g = encodePolyline([[52.5, 13.4], [52.51, 13.4]]);
    const priv: WayRec = { id: "w8", g, s: [{ d: "l", t: "bay", r: [], u: ["access=private"] }] };
    const load: WayRec = { id: "w9", g, s: [{ d: "l", t: "lane", r: [{ kind: "loading_only" }], x: 2, ro: [{ days: ["mo"], from: "09:00", to: "20:00" }] }] };
    for (const h of ["03:00", "12:00", "22:00"]) {
      expect(new WayLineCache().get(priv, at("2026-12-02", h), {})[0].properties.c).toBe("unclear");
      expect(new WayLineCache().get(load, at("2026-12-02", h), {})[0].properties.c).toBe("unclear");
    }
  });
});
