import { describe, expect, it } from "vitest";
import { isAdventSaturday } from "./holidays";
import { evaluate } from "./evaluate";
import { berlinToDate as at } from "./time";
import type { Regulation, SignReading } from "./types";

describe("Advent Saturdays", () => {
  it("2026: Saturdays after the 1st Advent (29 Nov) up to 24 Dec", () => {
    expect(["2026-11-28", "2026-12-05", "2026-12-12", "2026-12-19", "2026-12-26"].map(isAdventSaturday)).toEqual([false, true, true, true, false]);
  });
  it("2027: 24 Dec is a Friday, the Saturdays are 4, 11 and 18 Dec", () => {
    expect(["2027-11-27", "2027-12-04", "2027-12-11", "2027-12-18", "2027-12-25"].map(isAdventSaturday)).toEqual([false, true, true, true, false]);
  });
  it("2022: 24 Dec is itself a Saturday and counts", () => {
    expect(isAdventSaturday("2022-12-24")).toBe(true);
    expect(isAdventSaturday("2022-12-03")).toBe(true);
    expect(isAdventSaturday("2022-11-26")).toBe(false);
  });
  it("never on other weekdays", () => {
    expect(isAdventSaturday("2026-12-06")).toBe(false); // Sunday
    expect(isAdventSaturday("2026-12-09")).toBe(false); // Wednesday
  });
});

// Spandau zone 10: Mo-Fr 9-17, Sa 9-14, Advent Saturdays 9-17
const paid: Regulation = {
  kind: "paid",
  when: [
    { days: ["mo", "tu", "we", "th", "fr"], from: "09:00", to: "17:00", excludeHolidays: true },
    { days: ["sa"], from: "09:00", to: "14:00", excludeHolidays: true },
    { days: ["sa"], from: "09:00", to: "17:00", excludeHolidays: true, adventOnly: true },
  ],
};
const read = (): SignReading => ({ kind: "parking_sign", regulations: [paid], confidence: "high" } as SignReading);
const status = (date: string, time: string) => evaluate(read(), at(date, time), {}).status;

describe("Advents-Sa hours in the rules engine", () => {
  it("an ordinary Saturday is free from 14:00", () => {
    expect(status("2026-11-21", "15:00")).toBe("allowed");
    expect(status("2026-11-21", "12:00")).toBe("allowed_conditions");
  });
  it("an Advent Saturday is paid until 17:00", () => {
    expect(status("2026-12-12", "15:00")).toBe("allowed_conditions");
    expect(status("2026-12-12", "17:30")).toBe("allowed");
  });
  it("weekdays are unchanged", () => {
    expect(status("2026-12-09", "16:00")).toBe("allowed_conditions");
    expect(status("2026-12-09", "18:00")).toBe("allowed");
  });
});

describe("statusOnly", () => {
  it("gives the same status as the full evaluation, without the look-ahead", () => {
    const regs = [{ kind: "paid" as const, when: [{ days: ["mo" as const, "tu" as const, "we" as const, "th" as const, "fr" as const], from: "09:00", to: "20:00" }] }];
    const r = { kind: "parking_sign" as const, regulations: regs, confidence: "high" as const };
    for (const iso of ["2026-12-02T10:00:00+01:00", "2026-12-02T21:00:00+01:00", "2026-12-06T12:00:00+01:00"]) {
      const full = evaluate(r, new Date(iso)), fast = evaluate(r, new Date(iso), {}, { statusOnly: true });
      expect(fast.status).toBe(full.status);
      expect(fast.canParkNow).toBe(full.canParkNow);
      expect(fast.nextChange).toBeNull();
    }
  });
});
