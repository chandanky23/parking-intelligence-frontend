import { describe, expect, it } from "vitest";
import { buildMessage, calendarEvent, recommended, reminderOptions } from "./plan";
import { buildIcs } from "@/lib/share/ics";
import { evaluate } from "@/lib/rules/evaluate";
import { berlinToDate as at } from "@/lib/rules/time";
import type { Regulation, SignReading, Verdict } from "@/lib/rules/types";
import de from "@/lib/i18n/de";
import en from "@/lib/i18n/en";

const reading = (regulations: Regulation[]): Pick<SignReading, "kind" | "regulations" | "confidence"> => ({
  kind: "parking_sign",
  regulations,
  confidence: "high",
});
const MO_FR = ["mo", "tu", "we", "th", "fr"] as const;

describe("reminderOptions", () => {
  it("offers leads before the disc deadline, recommends 15 min", () => {
    const now = at("2026-11-30", "10:10");
    const v = evaluate(reading([{ kind: "parking_disc", maxStayMinutes: 120 }]), now); // leave by 12:30
    const o = reminderOptions(v, now);
    expect(o.map((x) => x.leadMin)).toEqual([5, 15, 30, 60]);
    expect(o.every((x) => x.kind === "parking_expiry")).toBe(true);
    expect(recommended(o)?.leadMin).toBe(15);
    expect(new Date(o[1].fireAt).toISOString()).toBe(at("2026-11-30", "12:15").toISOString());
  });

  it("drops leads that would already be in the past", () => {
    const now = at("2026-11-30", "12:20");
    const v = evaluate(reading([{ kind: "parking_disc", maxStayMinutes: 120 }]), at("2026-11-30", "10:10")); // 12:30
    const o = reminderOptions(v, now);
    expect(o.map((x) => x.leadMin)).toEqual([5]);
    expect(recommended(o)?.leadMin).toBe(5);
  });

  it("offers nothing when the deadline is under a minute away", () => {
    const v = evaluate(reading([{ kind: "parking_disc", maxStayMinutes: 120 }]), at("2026-11-30", "10:10"));
    expect(reminderOptions(v, at("2026-11-30", "12:29"))).toEqual([]);
  });

  it("classifies a starting restriction as rule_change / temp_no_parking", () => {
    const now = at("2026-12-01", "10:00");
    const r = [{ kind: "no_stopping", validFrom: "2026-12-02T07:00", validTo: "2026-12-03" }] as Regulation[];
    const v = evaluate(reading(r), now);
    expect(v.canParkNow).toBe(true);
    expect(reminderOptions(v, now, true)[0].kind).toBe("temp_no_parking");
    expect(reminderOptions(v, now, false)[0].kind).toBe("rule_change");
  });

  it("offers timers when there is no time limit, none when parking is not possible", () => {
    const now = at("2026-11-30", "10:00");
    const free = evaluate(reading([{ kind: "parking_allowed" }]), now);
    expect(reminderOptions(free, now).map((o) => [o.mode, o.leadMin])).toEqual([["timer", 60], ["timer", 120], ["timer", 180]]);
    const no = evaluate(reading([{ kind: "no_stopping" }]), now);
    expect(reminderOptions(no, now)).toEqual([]);
  });
});

describe("messages", () => {
  const now = at("2026-11-30", "10:10");
  const v: Verdict = evaluate(reading([{ kind: "parking_disc", maxStayMinutes: 120 }]), now);
  const opt = reminderOptions(v, now)[1];

  it("is written in the user's language", () => {
    expect(buildMessage(opt, v, de.remind, de.verdict, "de", now)).toEqual({
      title: "Parkzeit läuft ab",
      body: "In 15 Min. (12:30) musst du weg sein.",
    });
    expect(buildMessage(opt, v, en.remind, en.verdict, "en", now).title).toBe("Parking time is running out");
  });

  it("names the incoming rule for rule changes", () => {
    const t0 = at("2026-11-30", "10:00");
    const r = reading([{ kind: "no_parking", when: [{ days: [...MO_FR], from: "15:00", to: "19:00" }] }]);
    const vv = evaluate(r, t0);
    const o = reminderOptions(vv, t0)[1];
    const m = buildMessage(o, vv, de.remind, de.verdict, "de", t0);
    expect(m.title).toBe("Parken endet bald");
    expect(m.body).toContain("15:00");
    expect(m.body).toContain("Nein, hier nicht parken");
  });

  it("builds a calendar event that starts at the deadline with two alarms", () => {
    const ev = calendarEvent(opt, de.remind, "de", now);
    expect(ev.start).toBe(opt.deadline);
    expect(ev.alarms).toEqual([15, 5]);
    expect(ev.title).toContain("12:30");
  });
});

describe("ics", () => {
  const ics = buildIcs({
    uid: "x",
    title: "Auto wegfahren, bitte; sofort",
    start: new Date("2026-11-30T11:30:00Z"),
    alarms: [15, 5, 15],
    geo: { lat: 52.5, lng: 13.4 },
    description: "Zeile1\nZeile2",
    now: new Date("2026-11-30T09:00:00Z"),
  });
  it("is a valid-looking calendar with CRLF endings and escaped text", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261130T113000Z");
    expect(ics).toContain("DTEND:20261130T114500Z");
    expect(ics).toContain("SUMMARY:Auto wegfahren\\, bitte\\; sofort");
    expect(ics).toContain("DESCRIPTION:Zeile1\\nZeile2");
    expect(ics).toContain("GEO:52.500000;13.400000");
  });
  it("de-duplicates alarms and uses negative duration triggers", () => {
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(ics).toContain("TRIGGER:-PT15M");
    expect(ics).toContain("TRIGGER:-PT5M");
    expect(buildIcs({ uid: "y", title: "t", start: new Date(), alarms: [0] })).toContain("TRIGGER:PT0S");
  });
  it("folds long lines at 75 octets", () => {
    const long = buildIcs({ uid: "z", title: "ä".repeat(100), start: new Date(), alarms: [5] });
    for (const line of long.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
