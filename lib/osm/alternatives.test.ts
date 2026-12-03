import { describe, expect, it } from "vitest";
import { berlinToDate as at } from "@/lib/rules/time";
import { encodePolyline } from "./geo";
import type { CellData, SideRec, WayRec } from "./query";
import { findAlternatives, needsAlternatives } from "./alternatives";
import { parseSince, zoneNotice } from "./zonenew";

const way = (id: string, name: string, lat: number, sides: SideRec[]): WayRec => ({ id, n: name, g: encodePolyline([[lat, 13.4], [lat, 13.401]]), s: sides });
const paid = (eur: number, from = "09:00", to = "20:00"): SideRec => ({ d: "l", t: "lane", r: [{ kind: "paid", when: [{ days: ["mo", "tu", "we", "th", "fr"], from, to }] }], eur: [eur] });
const mapped = (r: SideRec["r"]): SideRec => ({ d: "l", t: "lane", r });
const cell = (...ways: WayRec[]): CellData[] => [{ ways, lots: [], machines: [] }];
const wed = (t: string) => at("2026-12-02", t);
const here = { lat: 52.5, lng: 13.4 };

describe("findAlternatives", () => {
  it("does nothing where parking is already free", () => {
    expect(needsAlternatives("free")).toBe(false);
    expect(needsAlternatives("free_assumed")).toBe(false);
    expect(findAlternatives(cell(way("w1", "A", 52.5003, [paid(2)])), wed("12:00"), {}, here, { cls: "free" })).toEqual([]);
  });

  it("suggests a street that is free at this time, with when it stops", () => {
    const cells = cell(
      way("w1", "Paid Street", 52.5003, [paid(3)]),
      way("w2", "Evening Street", 52.5006, [{ d: "l", t: "lane", r: [{ kind: "paid", when: [{ days: ["mo", "tu", "we", "th", "fr"], from: "09:00", to: "12:00" }] }] }]),
    );
    const r = findAlternatives(cells, wed("14:00"), {}, here, { cls: "paid", eur: [3] });
    expect(r.map((a) => [a.name, a.kind])).toEqual([["Evening Street", "free"]]);
    expect(r[0].distM).toBeGreaterThan(50);
  });

  it("suggests cheaper paid streets only when they really are cheaper", () => {
    const cells = cell(way("w1", "Cheap", 52.5004, [paid(2)]), way("w2", "Same", 52.5005, [paid(3)]), way("w3", "Dear", 52.5006, [paid(4)]));
    const r = findAlternatives(cells, wed("12:00"), {}, here, { cls: "paid", eur: [3] });
    expect(r).toEqual([expect.objectContaining({ name: "Cheap", kind: "cheaper", eur: 2, ownEur: 3 })]);
  });

  it("is limited to the radius and never to the own street", () => {
    const cells = cell(way("w1", "Own", 52.5002, [mapped([{ kind: "parking_allowed" }])]), way("w2", "Far", 52.52, [mapped([{ kind: "parking_allowed" }])]));
    expect(findAlternatives(cells, wed("12:00"), {}, here, { cls: "ban", wayId: "w1" })).toEqual([]);
  });

  it("looks a bit further (up to 1200 m) when nothing is close, but no further", () => {
    const near = cell(way("w2", "Walk", 52.509, [mapped([{ kind: "parking_allowed" }])])); // ~1 km
    expect(findAlternatives(near, wed("12:00"), {}, here, { cls: "ban" }).map((a) => a.name)).toEqual(["Walk"]);
  });

  it("offers a street with no mapped rule only as a last resort, and only one", () => {
    const cells = cell(way("w1", "Quiet A", 52.5003, [{ d: "l", t: "lane", r: [] }]), way("w2", "Quiet B", 52.5004, [{ d: "l", t: "lane", r: [] }]));
    const r = findAlternatives(cells, wed("12:00"), {}, here, { cls: "ban" });
    expect(r).toHaveLength(1);
    expect(r[0].kind).toBe("unmapped");
    const withFree = cell(...cells[0].ways, way("w3", "Free", 52.5005, [mapped([{ kind: "parking_allowed" }])]));
    expect(findAlternatives(withFree, wed("12:00"), {}, here, { cls: "ban" }).map((a) => a.kind)).toEqual(["free"]);
  });

  it("skips uncertain streets (sources disagree) and unmapped sides", () => {
    const cells = cell(way("w1", "Uncertain", 52.5003, [{ ...mapped([{ kind: "parking_allowed" }]), x: 1 }]), way("w2", "Nothing", 52.5004, [{ d: "l", t: "none", r: [] }]));
    expect(findAlternatives(cells, wed("12:00"), {}, here, { cls: "ban" })).toEqual([]);
  });
});

describe("zone notices", () => {
  it("reads the date formats of the official list", () => {
    expect(parseSince("01.06.2026")).toBe("2026-06-01");
    expect(parseSince("ab 01.12.24")).toBe("2024-12-01");
    expect(parseSince("vor 2019")).toBeNull();
    expect(parseSince(undefined)).toBeNull();
    expect(parseSince("31.02.2026")).toBeNull();
  });
  const zones = [{ no: "58", since: "01.10.2026" }, { no: "68", since: "01.06.2026" }, { no: "9", since: "vor 2019" }, { no: "41", since: "01.10.2010" }, { no: "41", since: "01.12.2025" }, { no: "99", since: "01.03.2027" }];
  it("flags a zone that started recently or starts soon", () => {
    expect(zoneNotice(zones, "58", "2026-12-03")).toEqual({ kind: "new", date: "2026-10-01" });
    expect(zoneNotice(zones, "99", "2026-12-03")).toEqual({ kind: "soon", date: "2027-03-01" });
  });
  it("says nothing for old zones, unknown dates, unknown zones or zones whose number is shared with different dates", () => {
    expect(zoneNotice(zones, "68", "2026-12-03")).toBeNull(); // 185 days
    expect(zoneNotice(zones, "9", "2026-12-03")).toBeNull();
    expect(zoneNotice(zones, "41", "2026-12-03")).toBeNull();
    expect(zoneNotice(zones, "7", "2026-12-03")).toBeNull();
    expect(zoneNotice(zones, undefined, "2026-12-03")).toBeNull();
  });
});
