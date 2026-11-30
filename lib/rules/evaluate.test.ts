import { describe, expect, it } from "vitest";
import { evaluate } from "./evaluate";
import { berlinToDate as at, localParts } from "./time";
import { holidays } from "./holidays";
import type { Regulation, SignReading } from "./types";

const reading = (regulations: Regulation[]): SignReading => ({
  kind: "parking_sign",
  signs: [],
  regulations,
  detectedText: "",
  explanation: "",
  warnings: [],
  confidence: "high",
});
const MO_FR = ["mo", "tu", "we", "th", "fr"] as const;
const MO_SA = ["mo", "tu", "we", "th", "fr", "sa"] as const;
const hm = (iso: string | null | undefined) => (iso ? localParts(new Date(iso)) : null);

describe("time helpers", () => {
  it("converts Berlin local time across DST", () => {
    expect(at("2026-07-01", "12:00").toISOString()).toBe("2026-07-01T10:00:00.000Z");
    expect(at("2026-12-01", "12:00").toISOString()).toBe("2026-12-01T11:00:00.000Z");
  });
  it("knows Berlin holidays", () => {
    const h = holidays(2026, "BE");
    expect(h.get("2026-03-08")).toBe("Internationaler Frauentag");
    expect(h.get("2026-04-03")).toBe("Karfreitag");
    expect(h.get("2026-05-14")).toBe("Christi Himmelfahrt");
    expect(h.has("2026-10-31")).toBe(false);
    expect(holidays(2026, "BB").has("2026-10-31")).toBe(true);
    expect(holidays(2026, "SN").get("2026-11-18")).toBe("Buß- und Bettag");
  });
});

describe("evaluate", () => {
  it("absolute no stopping is never allowed", () => {
    const v = evaluate(reading([{ kind: "no_stopping" }]), at("2026-11-30", "10:00"));
    expect(v.status).toBe("not_allowed");
    expect(v.canParkNow).toBe(false);
    expect(v.nextChange).toBeNull();
  });

  it("time-limited no parking ends at the window end", () => {
    const r = reading([{ kind: "no_parking", when: [{ days: [...MO_FR], from: "07:00", to: "19:00" }] }]);
    const v = evaluate(r, at("2026-11-30", "10:00")); // Monday
    expect(v.status).toBe("not_allowed");
    expect(v.requirements).toEqual([{ type: "short_stop_only" }]);
    expect(hm(v.nextChange?.at)).toMatchObject({ date: "2026-11-30", minutes: 19 * 60 });
    const sat = evaluate(r, at("2026-12-05", "10:00"));
    expect(sat.status).toBe("allowed");
    expect(hm(sat.leaveBy)).toMatchObject({ date: "2026-12-07", minutes: 7 * 60 });
  });

  it("parking disc rounds to next half hour", () => {
    const v = evaluate(reading([{ kind: "parking_disc", maxStayMinutes: 120 }]), at("2026-11-30", "10:10"));
    expect(v.status).toBe("allowed_conditions");
    expect(hm(v.discTime)).toMatchObject({ minutes: 10 * 60 + 30 });
    expect(hm(v.leaveBy)).toMatchObject({ date: "2026-11-30", minutes: 12 * 60 + 30 });
  });

  it("disc window ending before the limit lets you stay", () => {
    const r = reading([
      { kind: "parking_disc", maxStayMinutes: 120, when: [{ days: [...MO_FR], from: "08:00", to: "18:00" }] },
    ]);
    const v = evaluate(r, at("2026-11-30", "17:00"));
    expect(v.status).toBe("allowed_conditions");
    // Restriction resumes Tuesday 08:00 → 2h from then
    expect(hm(v.leaveBy)).toMatchObject({ date: "2026-12-01", minutes: 10 * 60 });
  });

  it("paid zone with resident exemption is personalised", () => {
    const r = reading([
      {
        kind: "paid",
        when: [{ days: [...MO_SA], from: "09:00", to: "20:00" }],
        exemptions: ["residents"],
        permitZone: "23",
      },
    ]);
    const now = at("2026-11-30", "12:00");
    const anon = evaluate(r, now);
    expect(anon.status).toBe("allowed_conditions");
    expect(anon.requirements).toEqual([{ type: "ticket" }]);
    const resident = evaluate(r, now, { residentZone: "Zone 23" });
    expect(resident.status).toBe("allowed");
    expect(resident.personalised).toBe(true);
    const other = evaluate(r, now, { residentZone: "41" });
    expect(other.status).toBe("allowed_conditions");
  });

  it("residents only until the evening", () => {
    const r = reading([
      { kind: "residents_only", permitZone: "7", when: [{ days: [...MO_SA], from: "09:00", to: "22:00" }] },
    ]);
    const v = evaluate(r, at("2026-11-30", "12:00"));
    expect(v.status).toBe("residents_only");
    expect(v.nextChange?.status).toBe("allowed");
    expect(hm(v.nextChange?.at)).toMatchObject({ minutes: 22 * 60 });
    expect(evaluate(r, at("2026-11-30", "12:00"), { residentZone: "7" }).status).toBe("allowed");
  });

  it("werktags windows skip public holidays", () => {
    const r = reading([
      { kind: "no_parking", when: [{ days: [...MO_SA], from: "08:00", to: "18:00", excludeHolidays: true }] },
    ]);
    expect(evaluate(r, at("2026-12-25", "10:00")).status).toBe("allowed"); // Friday, Christmas
    expect(evaluate(r, at("2026-12-23", "10:00")).status).toBe("not_allowed");
  });

  it("overnight windows carry into the next morning", () => {
    const r = reading([{ kind: "no_parking", when: [{ days: [...MO_FR], from: "22:00", to: "06:00" }] }]);
    expect(evaluate(r, at("2026-12-01", "03:00")).status).toBe("not_allowed"); // Tue 03:00 (from Mon)
    expect(evaluate(r, at("2026-11-30", "03:00")).status).toBe("allowed"); // Mon 03:00 (Sun not listed)
  });

  it("temporary no-stopping zones start in the future", () => {
    const r = reading([{ kind: "no_stopping", validFrom: "2026-12-02T07:00", validTo: "2026-12-03" }]);
    const v = evaluate(r, at("2026-12-01", "10:00"));
    expect(v.status).toBe("allowed");
    expect(hm(v.leaveBy)).toMatchObject({ date: "2026-12-02", minutes: 7 * 60 });
    expect(evaluate(r, at("2026-12-03", "23:00")).status).toBe("not_allowed");
    expect(evaluate(r, at("2026-12-04", "00:30")).status).toBe("allowed");
  });

  it("EV charging bays only for EVs", () => {
    const r = reading([{ kind: "ev_charging_only" }]);
    expect(evaluate(r, at("2026-11-30", "10:00")).status).toBe("not_allowed");
    expect(evaluate(r, at("2026-11-30", "10:00"), { ev: true }).canParkNow).toBe(true);
  });

  it("non-signs are unclear", () => {
    const v = evaluate({ kind: "not_a_sign", regulations: [], confidence: "high" }, new Date());
    expect(v.status).toBe("unclear");
  });
});

describe("fast Berlin time", () => {
  it("matches the Intl reference across years, DST switches and midnights", async () => {
    const { localParts, localPartsIntl } = await import("./time");
    const instants: number[] = [];
    // every 7 minutes for 2024-2031 would be ~4M; sample densely around DST switches and randomly elsewhere
    for (const y of [2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031]) {
      for (const m of [2, 9]) {
        const last = new Date(Date.UTC(y, m + 1, 0));
        const sw = Date.UTC(y, m, last.getUTCDate() - last.getUTCDay(), 1);
        for (let k = -150; k <= 150; k += 5) instants.push(sw + k * 60_000);
      }
    }
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let i = 0; i < 20000; i++) instants.push(Date.UTC(2024, 0, 1) + Math.floor(rnd() * 8 * 365 * 86400_000));
    const bad = instants.filter((ms) => {
      const a = localParts(new Date(ms)), b = localPartsIntl(new Date(ms));
      return a.date !== b.date || a.day !== b.day || a.minutes !== b.minutes;
    });
    expect(bad).toEqual([]);
  });
});
