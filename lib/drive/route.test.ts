import { describe, expect, it } from "vitest";
import { formatKm, formatMin, parseOsrm, progress, snap, thin, type LngLat, nearGoal } from "./route";

const line: LngLat[] = [[13.4, 52.5], [13.41, 52.5], [13.41, 52.51]]; // east ~680 m, then north ~1110 m

describe("parseOsrm", () => {
  it("reads a good answer", () => {
    const r = parseOsrm({ code: "Ok", routes: [{ distance: 1234.4, duration: 200.2, geometry: { coordinates: line } }] });
    expect(r).toEqual({ distanceM: 1234, durationS: 200, coords: line });
  });
  it("rejects errors, empty and broken answers", () => {
    expect(parseOsrm(null)).toBeNull();
    expect(parseOsrm({ code: "NoRoute", routes: [] })).toBeNull();
    expect(parseOsrm({ code: "Ok", routes: [{ distance: 1, duration: 1, geometry: { coordinates: [[1, 2]] } }] })).toBeNull();
    expect(parseOsrm({ code: "Ok", routes: [{ distance: NaN, duration: 1, geometry: { coordinates: line } }] })).toBeNull();
  });
});

describe("thin", () => {
  it("keeps first and last and caps the length", () => {
    const many: LngLat[] = Array.from({ length: 1000 }, (_, i) => [13 + i / 1e4, 52]);
    const t = thin(many, 100);
    expect(t).toHaveLength(100);
    expect(t[0]).toEqual(many[0]);
    expect(t[99]).toEqual(many[999]);
  });
});

describe("snap / progress", () => {
  it("is on the line at the start", () => {
    const s = snap(line, 52.5, 13.4);
    expect(s.off).toBeLessThan(1);
    expect(s.along).toBeLessThan(1);
  });
  it("measures the distance off the road", () => {
    const s = snap(line, 52.5009, 13.405); // ~100 m north of the first leg
    expect(s.off).toBeGreaterThan(90);
    expect(s.off).toBeLessThan(110);
  });
  it("reports what is left", () => {
    const r = { distanceM: 1800, durationS: 360, coords: line };
    const p = progress(r, 52.5, 13.41); // at the corner
    expect(p.off).toBeLessThan(2);
    expect(p.remainingM).toBeGreaterThan(1050);
    expect(p.remainingM).toBeLessThan(1170);
    expect(p.remainingS).toBeLessThan(300);
    expect(progress(r, 52.51, 13.41).remainingS).toBe(0);
  });
});

describe("format", () => {
  it("formats distance and time", () => {
    expect(formatKm(420, "en")).toBe("420 m");
    expect(formatKm(2435, "de")).toBe("2,4 km");
    expect(formatKm(2435, "en")).toBe("2.4 km");
    expect(formatMin(20)).toBe("1 min");
    expect(formatMin(269)).toBe("4 min");
  });
});

describe("nearGoal", () => {
  const goal = { lat: 52.5, lng: 13.4 };
  it("counts a short road distance", () => expect(nearGoal(200, null, null)).toBe(true));
  it("counts a destination close by even when the road loops", () => expect(nearGoal(1400, { lat: 52.501, lng: 13.4 }, goal)).toBe(true));
  it("is false when far both ways", () => expect(nearGoal(1400, { lat: 52.51, lng: 13.4 }, goal)).toBe(false));
});
