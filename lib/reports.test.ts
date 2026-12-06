import { describe, expect, it } from "vitest";
import { REPORT, sharable, summarizeReports, usualAtHour } from "./reports";

describe("reports", () => {
  it("accepts only the shareable tags", () => {
    expect(REPORT.safeParse({ place: "w123", side: "l", tag: "sign" }).success).toBe(true);
    expect(REPORT.safeParse({ place: "w123", side: null, tag: "ticket" }).success).toBe(false);
    expect(REPORT.safeParse({ place: "W 1", side: "l", tag: "sign" }).success).toBe(false);
  });
  it("hides a tag until three different devices said it", () => {
    const row = (tag: string, h: string) => ({ tag, visitor_day_hash: h });
    expect(summarizeReports([row("sign", "a"), row("sign", "b")])).toBeNull();
    expect(summarizeReports([row("sign", "a"), row("sign", "a"), row("sign", "a")])).toBeNull(); // one device, many taps
    expect(summarizeReports([row("sign", "a"), row("sign", "b"), row("sign", "c"), row("easy", "a")])).toEqual({ sign: 3 });
  });
  it("live reports need two devices and expire", () => {
    const now = Date.parse("2026-12-06T20:00:00Z");
    const at = (min: number) => new Date(now - min * 60_000).toISOString();
    const row = (tag: string, h: string, min: number) => ({ tag, visitor_day_hash: h, created_at: at(min) });
    expect(summarizeReports([row("full", "a", 10)], now)).toBeNull();
    expect(summarizeReports([row("full", "a", 10), row("full", "b", 20)], now)).toEqual({ full: 2 });
    expect(summarizeReports([row("full", "a", 150), row("full", "b", 200)], now)).toBeNull(); // older than 2 h
    expect(summarizeReports([row("closed", "a", 400), row("closed", "b", 500)], now)).toEqual({ closed: 2 }); // closed lasts 12 h
  });
  it("a newer found-a-space cancels an older full", () => {
    const now = Date.parse("2026-12-06T20:00:00Z");
    const at = (min: number) => new Date(now - min * 60_000).toISOString();
    const r = [{ tag: "full", visitor_day_hash: "a", created_at: at(40) }, { tag: "full", visitor_day_hash: "b", created_at: at(35) }, { tag: "found", visitor_day_hash: "c", created_at: at(5) }, { tag: "found", visitor_day_hash: "d", created_at: at(3) }];
    expect(summarizeReports(r, now)).toEqual({ found: 2 });
    expect(summarizeReports(r.slice(0, 2), now)).toEqual({ full: 2 });
  });
  it("lasting reports older than 90 days are forgotten", () => {
    const old = new Date(Date.now() - 100 * 86_400_000).toISOString();
    expect(summarizeReports(["a", "b", "c"].map((h) => ({ tag: "sign", visitor_day_hash: h, created_at: old })))).toBeNull();
  });
  it("says usually easy or hard at this hour only with enough devices and a clear majority", () => {
    const r = (tag: string, h: string, hour: number) => ({ tag, visitor_day_hash: h, hour_berlin: hour });
    expect(usualAtHour([r("hard", "a", 18), r("hard", "b", 19), r("hard", "c", 17)], 18)).toBe("hard");
    expect(usualAtHour([r("hard", "a", 18), r("easy", "b", 18), r("hard", "c", 18)], 18)).toBe("hard");
    expect(usualAtHour([r("hard", "a", 18), r("easy", "b", 18), r("easy", "c", 18), r("hard", "d", 18)], 18)).toBeNull(); // split evenly
    expect(usualAtHour([r("hard", "a", 18), r("hard", "b", 3), r("hard", "c", 4)], 18)).toBeNull(); // other hours do not count
  });
  it("shares only the shareable ticks, never tickets", () => {
    expect(sharable(["ticket", "sign", "easy"])).toEqual(["sign", "easy"]);
  });
});
