import { describe, expect, it } from "vitest";
import { scoreReading } from "./compare";
import type { Regulation } from "@/lib/rules/types";

const MO_FR = ["mo", "tu", "we", "th", "fr"] as const;
const act = (regulations: Regulation[], kind: "parking_sign" | "not_a_sign" = "parking_sign") => ({ kind, regulations, confidence: "high" as const });

describe("scoreReading", () => {
  const exp = { kind: "parking_sign" as const, regulations: [{ kind: "no_parking", when: [{ days: [...MO_FR], from: "07:00", to: "19:00" }] }] as Regulation[] };

  it("scores an identical reading as correct and exact", () => {
    const s = scoreReading(exp, act(exp.regulations));
    expect(s).toMatchObject({ kindOk: true, regsExact: true, correct: true, verdictAgree: 1 });
  });

  it("accepts equivalent spellings (time format, day order, parking_allowed noise)", () => {
    const s = scoreReading(exp, act([
      { kind: "parking_allowed" },
      { kind: "no_parking", when: [{ days: ["fr", "mo", "tu", "we", "th"], from: "7:00", to: "19:00" }] },
    ]));
    expect(s.regsExact).toBe(true);
    expect(s.correct).toBe(true);
  });

  it("flags wrong hours as wrong in both views", () => {
    const s = scoreReading(exp, act([{ kind: "no_parking", when: [{ days: [...MO_FR], from: "08:00", to: "19:00" }] }]));
    expect(s.regsExact).toBe(false);
    expect(s.missing.length).toBe(1);
    expect(s.correct).toBe(false);
  });

  it("detects a holiday mistake that exact fields would also catch", () => {
    const e = { kind: "parking_sign" as const, regulations: [{ kind: "no_parking", when: [{ days: [...MO_FR, "sa"], from: "08:00", to: "18:00", excludeHolidays: true }] }] as Regulation[] };
    const wrong = act([{ kind: "no_parking", when: [{ days: [...MO_FR, "sa"], from: "08:00", to: "18:00" }] }]);
    expect(scoreReading(e, wrong).correct).toBe(false); // differs on the public-holiday check
  });

  it("treats a missing restriction as wrong and a wrong kind as wrong", () => {
    expect(scoreReading(exp, act([])).correct).toBe(false);
    expect(scoreReading({ kind: "parking_sign", regulations: [{ kind: "no_stopping" }] }, act([{ kind: "no_stopping" }], "not_a_sign")).kindOk).toBe(false);
  });

  it("respects ignored fields", () => {
    const e = { kind: "parking_sign" as const, regulations: [{ kind: "no_stopping", validFrom: "2026-12-02T07:00", validTo: "2026-12-03T18:00" }] as Regulation[], ignore: ["when" as const] };
    const a = act([{ kind: "no_stopping", validFrom: "2026-12-02T07:00", validTo: "2026-12-03T18:00", when: [{ days: ["mo", "tu", "we", "th", "fr", "sa", "su"], from: "07:00", to: "18:00" }] }]);
    expect(scoreReading(e, a).regsExact).toBe(true);
  });
});
