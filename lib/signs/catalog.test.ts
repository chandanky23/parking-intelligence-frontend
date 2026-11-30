import { describe, expect, it } from "vitest";
import { CATALOG } from "./catalog";
import { VERIFIED_CODES, sanitizeReading, verifiedCode } from "./verified";
import { evaluate } from "@/lib/rules/evaluate";
import { berlinToDate as at } from "@/lib/rules/time";
import type { Regulation } from "@/lib/rules/types";

describe("sign catalogue", () => {
  it("has unique ids and complete bilingual content", () => {
    expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length);
    for (const e of CATALOG) {
      for (const l of ["de", "en"] as const) {
        expect(e.name[l].length, `${e.id} name ${l}`).toBeGreaterThan(2);
        expect(e.meaning[l].length, `${e.id} meaning ${l}`).toBeGreaterThan(10);
        expect(e.points[l].length, `${e.id} points ${l}`).toBeGreaterThan(0);
        if (e.example) {
          expect(e.example.label[l].length).toBeGreaterThan(2);
          expect(e.example.label[l], `${e.id} label repeats the UI prefix`).not.toMatch(/^(Beispiel|Example)/);
        }
      }
      expect(e.points.de.length).toBe(e.points.en.length);
    }
  });

  it("only shows official sign numbers that were verified", () => {
    for (const e of CATALOG) if (e.code) expect(VERIFIED_CODES.has(e.code), `${e.id} → ${e.code}`).toBe(true);
  });

  it("every live example evaluates to a definite answer at any time of the week", () => {
    const times = [at("2026-11-30", "10:00"), at("2026-12-05", "15:00"), at("2026-12-06", "03:00"), at("2026-12-25", "12:00")];
    for (const e of CATALOG) {
      if (!e.example) continue;
      const regs: Regulation[] =
        "regs" in e.example ? e.example.regs : [{ kind: "no_stopping", validFrom: "2026-12-01T07:00", validTo: "2026-12-02T18:00" }];
      for (const t of times) {
        const v = evaluate({ kind: "parking_sign", regulations: regs, confidence: "high" }, t, {});
        expect(v.status, `${e.id} at ${t.toISOString()}`).not.toBe("unclear");
      }
    }
  });

  it("resident-permit examples react to the profile", () => {
    const e = CATALOG.find((x) => x.id === "p-residents")!;
    const regs = "regs" in e.example! ? e.example.regs : [];
    const t = at("2026-11-30", "12:00");
    const read = { kind: "parking_sign" as const, regulations: regs, confidence: "high" as const };
    expect(evaluate(read, t, {}).status).toBe("residents_only");
    expect(evaluate(read, t, { residentZone: "23" }).canParkNow).toBe(true);
  });
});

describe("verified sign numbers", () => {
  it("normalises official numbers and drops unverified ones", () => {
    expect(verifiedCode("Zeichen 286")).toBe("286");
    expect(verifiedCode("290,1")).toBe("290.1");
    expect(verifiedCode("1020-32")).toBeUndefined();
    expect(verifiedCode("1040-30")).toBeUndefined();
    expect(verifiedCode(undefined)).toBeUndefined();
    const r = sanitizeReading({ signs: [{ code: "314", name: "P" }, { code: "1053-31", name: "Parkschein" }] });
    expect(r.signs.map((s) => s.code)).toEqual(["314", undefined]);
  });
});
