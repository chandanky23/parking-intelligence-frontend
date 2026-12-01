import { describe, expect, it } from "vitest";
import { answerSides, distToLine, nearestMachines, nearestWays, type CellData } from "./query";
import { encodePolyline } from "./geo";
import { berlinToDate as at } from "@/lib/rules/time";

// a straight street running north along lng 13.4000, from lat 52.5000 to 52.5010
const line: [number, number][] = [[52.5, 13.4], [52.501, 13.4]];
const way = {
  id: "w1", n: "Teststraße", g: encodePolyline(line),
  s: [
    { d: "l" as const, t: "lane", z: "64", r: [{ kind: "paid" as const, when: [{ days: ["mo", "tu", "we", "th", "fr", "sa"] as never, from: "09:00", to: "22:00" }], exemptions: ["residents" as const], permitZone: "64" }] },
    { d: "r" as const, t: "no", r: [{ kind: "no_parking" as const }] },
  ],
};
const cell: CellData = { ways: [way], lots: [], machines: [{ id: "n1", p: [52.5004, 13.4003] }, { id: "n2", p: [52.51, 13.41] }] };

describe("distToLine", () => {
  it("measures distance and tells which side of the street you are on", () => {
    const west = distToLine(52.5005, 13.3999, line); // west of a north-bound line = left
    const east = distToLine(52.5005, 13.4001, line);
    expect(west.dist).toBeGreaterThan(5); expect(west.dist).toBeLessThan(9);
    expect(west.side).toBe("l");
    expect(east.side).toBe("r");
  });
});

describe("nearestWays / answerSides", () => {
  it("finds the street within range and ignores far ones", () => {
    expect(nearestWays([cell], 52.5005, 13.3999)).toHaveLength(1);
    expect(nearestWays([cell], 52.52, 13.45)).toHaveLength(0);
  });
  it("answers per side and time, with the driver profile", () => {
    const tue = at("2026-12-01", "12:00"), night = at("2026-12-01", "23:00");
    const [l, r] = answerSides(way, tue);
    expect(l.verdict!.status).toBe("allowed_conditions"); // paid at noon
    expect(r.verdict!.status).toBe("not_allowed");
    expect(answerSides(way, night)[0].verdict!.status).toBe("allowed"); // free after 22:00
    expect(answerSides(way, tue, { residentZone: "64" })[0].verdict!.status).toBe("allowed");
  });
  it("assumes ordinary free parking when no rule is mapped, and says so", () => {
    const [a] = answerSides({ id: "w2", g: way.g, s: [{ d: "l", t: "lane", r: [] }] }, at("2026-12-01", "12:00"));
    expect(a.assumedFree).toBe(true);
    expect(a.verdict!.status).toBe("allowed");
  });
  it("says \"no space mapped\" instead of claiming a ban, and flags source conflicts", () => {
    const [none] = answerSides({ id: "w3", g: way.g, s: [{ d: "l", t: "none", r: [] }] }, at("2026-12-01", "12:00"));
    expect(none.noSpaceMapped).toBe(true);
    expect(none.verdict).toBeNull();
    const [c] = answerSides({ id: "w4", g: way.g, s: [{ d: "l", t: "lane", x: 1, eur: [3], r: way.s[0].r }] }, at("2026-12-01", "12:00"));
    expect(c.conflict).toBe(true);
    expect(c.uncertain).toBe(true);
    expect(c.eur).toEqual([3]);
  });
  it("treats a bay resolved from a separate area like a normal parking side", () => {
    const [b] = answerSides({ id: "w5", g: way.g, s: [{ d: "r", t: "bay", s: "bay", r: [] }] }, at("2026-12-01", "12:00"));
    expect(b.assumedFree).toBe(true);
  });
  it("finds the nearest ticket machines", () => {
    const m = nearestMachines([cell], 52.5005, 13.4003, 1);
    expect(m[0].m.id).toBe("n1");
    expect(m[0].distM).toBeLessThan(20);
  });
});
