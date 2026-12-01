import { describe, expect, it } from "vitest";
import { convertLot, convertWay, parseMaxstay } from "./convert";
import { evaluate } from "@/lib/rules/evaluate";
import { berlinToDate as at } from "@/lib/rules/time";

const MO_SA = ["mo", "tu", "we", "th", "fr", "sa"];

describe("convertWay with real Kreuzberg tags", () => {
  const ratibor = {
    name: "Ratiborstraße", "parking:left": "lane", "parking:left:fee": "yes",
    "parking:left:fee:conditional": "no @ (Mo-Sa 00:00-09:00,22:00-24:00; Su)",
    "parking:left:orientation": "parallel", "parking:left:zone": "64", "parking:right": "separate",
  };
  it("turns 'free outside 9-22, Sundays free' into paid windows and a residents exemption", () => {
    const w = convertWay(ratibor);
    expect(w.sides.map((s) => s.side)).toEqual(["left", "right"]);
    const left = w.sides[0];
    expect(left.type).toBe("lane");
    expect(left.regs).toEqual([{ kind: "paid", when: [{ days: MO_SA, from: "09:00", to: "22:00" }], exemptions: ["residents"], permitZone: "64" }]);
    expect(left.unsure).toEqual([]);
    expect(w.sides[1]).toMatchObject({ type: "separate", regs: [] });
  });
  it("the converted rules give the right live answers through the rules engine", () => {
    const regs = convertWay(ratibor).sides[0].regs;
    const read = { kind: "parking_sign" as const, regulations: regs, confidence: "high" as const };
    expect(evaluate(read, at("2026-12-01", "12:00"), {}).status).toBe("allowed_conditions"); // Tuesday noon: paid
    expect(evaluate(read, at("2026-12-01", "23:00"), {}).status).toBe("allowed"); // Tuesday 23:00: free
    expect(evaluate(read, at("2026-12-06", "12:00"), {}).status).toBe("allowed"); // Sunday: free
    expect(evaluate(read, at("2026-12-01", "12:00"), { residentZone: "64" }).status).toBe("allowed"); // zone 64 resident
  });
  it("expands parking:both to both sides", () => {
    const w = convertWay({ name: "Glogauer Straße", "parking:both": "lane", "parking:both:fee": "yes", "parking:both:zone": "64" });
    expect(w.sides).toHaveLength(2);
    expect(w.sides[0].regs[0]).toMatchObject({ kind: "paid", permitZone: "64" });
    expect(w.sides[0].regs[0]).not.toHaveProperty("when"); // paid always
  });
  it("side-specific tags override 'both'", () => {
    const w = convertWay({ "parking:both": "lane", "parking:right": "no" });
    expect(w.sides.find((s) => s.side === "left")!.type).toBe("lane");
    expect(w.sides.find((s) => s.side === "right")!.type).toBe("none");
  });
});

describe("convertWay edge cases", () => {
  it("no parking on a side", () => {
    expect(convertWay({ "parking:left": "no" }).sides[0]).toMatchObject({ type: "none", regs: [] }); // no space mapped, not a ban
    expect(convertWay({ "parking:left": "no_parking" }).sides[0]).toMatchObject({ type: "no", regs: [{ kind: "no_parking" }] });
    expect(convertWay({ "parking:left": "no_stopping" }).sides[0].regs).toEqual([{ kind: "no_stopping" }]);
  });
  it("paid only at stated times (fee=no + conditional yes) and holiday handling", () => {
    const w = convertWay({ "parking:right": "lane", "parking:right:fee": "no", "parking:right:fee:conditional": "yes @ (Mo-Fr 08:00-18:00; PH off)" });
    expect(w.sides[0].regs).toEqual([{ kind: "paid", when: [{ days: ["mo", "tu", "we", "th", "fr"], from: "08:00", to: "18:00", excludeHolidays: true }] }]);
  });
  it("timed restrictions", () => {
    const w = convertWay({ "parking:left": "lane", "parking:left:restriction:conditional": "no_parking @ (Mo-Fr 07:00-19:00)" });
    expect(w.sides[0].regs).toEqual([{ kind: "no_parking", when: [{ days: ["mo", "tu", "we", "th", "fr"], from: "07:00", to: "19:00" }] }]);
  });
  it("'no_parking @ (hours); none @ residents' is a residents-only rule, not a ban for everybody", () => {
    const w = convertWay({ "parking:left": "lane", "parking:left:zone": "29", "parking:left:restriction:conditional": "no_parking @ (09:00-24:00); none @ residents" });
    expect(w.sides[0].regs).toEqual([{ kind: "residents_only", permitZone: "29", when: [{ days: ["mo", "tu", "we", "th", "fr", "sa", "su"], from: "09:00", to: "24:00" }] }]);
    expect(w.sides[0].unsure).toEqual([]);
  });
  it("comma between the windows: 'no_parking @ (Mo-Fr 09:00-20:00, Sa 09:00-18:00); none @ residents' is residents only", () => {
    const w = convertWay({ "parking:left": "lane", "parking:left:zone": "14", "parking:left:restriction:conditional": "no_parking @ (Mo-Fr 09:00-20:00, Sa 09:00-18:00); none @ residents" });
    expect(w.sides[0].unsure).toEqual([]);
    expect(w.sides[0].regs).toEqual([
      { kind: "residents_only", permitZone: "14", when: [{ days: ["mo", "tu", "we", "th", "fr"], from: "09:00", to: "20:00" }, { days: ["sa"], from: "09:00", to: "18:00" }] },
    ]);
  });
  it("access=private / customers is not a parking ban: no rule, only a note", () => {
    const w = convertWay({ "parking:right": "lane", "parking:right:access": "private" });
    expect(w.sides[0].regs).toEqual([]);
    expect(w.sides[0].unsure).toEqual(["access=private"]);
  });
  it("keeps what it cannot read as 'unsure' instead of guessing", () => {
    const w = convertWay({ "parking:left": "lane", "parking:left:fee": "yes", "parking:left:fee:conditional": "no @ (sunrise-sunset)", "parking:left:maxstay": "3" });
    expect(w.sides[0].unsure).toEqual(["fee:conditional=no @ (sunrise-sunset)", "maxstay=3"]);
    expect(w.sides[0].regs).toEqual([{ kind: "paid" }]); // falls back to the plain fee=yes
  });
  it("flags legacy tagging and ignores streets without parking tags", () => {
    expect(convertWay({ "parking:lane:both": "parallel" })).toMatchObject({ legacy: true, sides: [] });
    expect(convertWay({ highway: "residential" }).sides).toEqual([]);
  });
});

describe("helpers and lots", () => {
  it("parses max stay", () => {
    expect(parseMaxstay("2 hours")).toBe(120);
    expect(parseMaxstay("30 minutes")).toBe(30);
    expect(parseMaxstay("1 day")).toBe(1440);
    expect(parseMaxstay("3")).toBeNull();
  });
  it("classifies garages, lots and street bays", () => {
    expect(convertLot({ amenity: "parking", parking: "underground", fee: "yes", capacity: "120", name: "P1" })).toMatchObject({ kind: "garage", capacity: 120, regs: [{ kind: "paid" }] });
    expect(convertLot({ amenity: "parking", parking: "surface" }).kind).toBe("lot");
    expect(convertLot({ amenity: "parking", parking: "street_side", fee: "yes", zone: "64" })).toMatchObject({ kind: "bay", zone: "64" });
  });
});
