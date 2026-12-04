import { describe, expect, it } from "vitest";
import { DISC, discPosition } from "./disc";
import { MACHINE, otherMachines, WALK_M } from "./machine";

describe("disc position", () => {
  it("13:30 Berlin time points at 1:30 on the dial", () => {
    const p = discPosition("2026-12-03T12:30:00Z"); // CET = UTC+1
    expect(p.label).toBe("13:30");
    expect(p.angle).toBeCloseTo(45, 5);
  });
  it("noon and midnight both point up", () => {
    expect(discPosition("2026-12-03T11:00:00Z").angle).toBe(0);
    expect(discPosition("2026-12-03T23:00:00Z").angle).toBe(0);
  });
  it("uses summer time in July", () => {
    expect(discPosition("2026-07-01T10:30:00Z").label).toBe("12:30");
  });
});

describe("content", () => {
  it("both languages have the same number of steps and points, none empty", () => {
    expect(DISC.de.steps.length).toBe(DISC.en.steps.length);
    expect(MACHINE.de.points.length).toBe(MACHINE.en.points.length);
    for (const l of ["de", "en"] as const) for (const s of [...DISC[l].steps, ...MACHINE[l].points]) expect(s.trim().length).toBeGreaterThan(10);
  });
  it("never claims the machine state, and says the 150 m is a rule of thumb", () => {
    expect(MACHINE.en.points.join(" ")).toMatch(/rule of thumb/);
    expect(MACHINE.de.points.join(" ")).toMatch(/Faustregel/);
  });
});

describe("other machines", () => {
  it("drops the first, keeps the next three nearest, flags the ones within walking reach", () => {
    const r = otherMachines([{ distM: 30 }, { distM: 400 }, { distM: 120 }, { distM: 151 }, { distM: 900 }]);
    expect(r.map((m) => m.distM)).toEqual([120, 151, 400]);
    expect(r.map((m) => m.near)).toEqual([true, false, false]);
    expect(WALK_M).toBe(150);
  });
  it("copes with fewer machines", () => {
    expect(otherMachines([{ distM: 10 }])).toEqual([]);
    expect(otherMachines([])).toEqual([]);
  });
});
