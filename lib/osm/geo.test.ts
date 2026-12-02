import { describe, expect, it } from "vitest";
import { decodePolyline, encodePolyline, geohashEncode, geohashNeighbours, pointInMultiPolygon } from "./geo";
import { parsePrice, parseZoneTimes, sameMonSat, windowsToDays } from "./zones";

describe("geo helpers", () => {
  it("round-trips polylines to ~1 m", () => {
    const pts: [number, number][] = [[52.49861, 13.41893], [52.49872, 13.4192], [52.4981, 13.41555]];
    const back = decodePolyline(encodePolyline(pts));
    back.forEach((p, i) => { expect(p[0]).toBeCloseTo(pts[i][0], 5); expect(p[1]).toBeCloseTo(pts[i][1], 5); });
  });
  it("geohash cells and neighbours", () => {
    const h = geohashEncode(52.4986, 13.4189, 6);
    expect(h).toHaveLength(6);
    const n = geohashNeighbours(h);
    expect(n).toHaveLength(9);
    expect(n).toContain(h);
  });
  it("point in polygon with a hole", () => {
    const mp = [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]]];
    expect(pointInMultiPolygon(2, 2, mp)).toBe(true);
    expect(pointInMultiPolygon(5, 5, mp)).toBe(false);
    expect(pointInMultiPolygon(20, 20, mp)).toBe(false);
  });
});

describe("official zone data", () => {
  it("reads the official hour strings", () => {
    const a = parseZoneTimes("Mo-Sa 9-22 Uhr")!;
    expect(a.days.mo).toEqual([[540, 1320]]);
    expect(a.days.su).toEqual([]);
    const b = parseZoneTimes("Mo-Fr 09-20 Uhr / Sa 09-18 Uhr")!;
    expect(b.days.fr).toEqual([[540, 1200]]);
    expect(b.days.sa).toEqual([[540, 1080]]);
    const c = parseZoneTimes("Mo-Fr 9-17 Uhr, Sa 9 -14 Uhr/ Advents-Sa 9 -17 Uhr")!;
    expect(c.unsure).toEqual([]);
    expect(c.advent).toEqual([540, 1020]);
    expect(c.days.sa).toEqual([[540, 840]]);
    expect(parseZoneTimes("täglich")).toBeNull();
  });
  it("copes with the typos in the official strings", () => {
    // missing "Uhr" after the first part
    const a = parseZoneTimes("Mo-Fr 9-20 / Sa 9-18 Uhr")!;
    expect(a.days.mo).toEqual([[540, 1200]]);
    expect(a.days.sa).toEqual([[540, 1080]]);
    expect(a.unsure).toEqual([]);
    // separator between the days and the hours
    expect(parseZoneTimes("Mo-Sa, 9-22 Uhr")!.days.fr).toEqual([[540, 1320]]);
    expect(parseZoneTimes("Mo-Sa / 9-20 Uhr")!.days.fr).toEqual([[540, 1200]]);
    // the same text twice, glued together
    expect(parseZoneTimes("Mo-Sa 9-22 UhrMo-Sa 9-22 Uhr")!.days.sa).toEqual([[540, 1320]]);
  });
  it("reads prices and compares schedules", () => {
    expect(parsePrice("4,00 Euro")).toEqual([4]);
    expect(parsePrice("3,00 bzw. 4,00 Euro")).toEqual([3, 4]);
    const osm = windowsToDays([{ days: ["mo", "tu", "we", "th", "fr", "sa"], from: "09:00", to: "22:00" }]);
    expect(sameMonSat(osm, parseZoneTimes("Mo-Sa 9-22 Uhr")!.days)).toBe(true);
    expect(sameMonSat(osm, parseZoneTimes("Mo-Sa 9-20 Uhr")!.days)).toBe(false);
  });
});
