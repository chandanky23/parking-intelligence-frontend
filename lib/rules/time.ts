import { DAYS, type Day } from "./types";

export const TZ = "Europe/Berlin";

const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

const WD: Record<string, Day> = { Mon: "mo", Tue: "tu", Wed: "we", Thu: "th", Fri: "fr", Sat: "sa", Sun: "su" };
const DAY_BY_UTC_INDEX: Day[] = ["su", "mo", "tu", "we", "th", "fr", "sa"];

export interface LocalParts {
  /** YYYY-MM-DD in Berlin */
  date: string;
  day: Day;
  /** minutes since local midnight */
  minutes: number;
}

/** Reference implementation via Intl (slow; kept for tests and as documentation of the fast path). */
export function localPartsIntl(d: Date): LocalParts {
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(d)) p[part.type] = part.value;
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    day: WD[p.weekday],
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
}

/**
 * Europe/Berlin is UTC+1 (CET) and UTC+2 (CEST). EU rule: summer time runs from 01:00 UTC on the last Sunday
 * of March to 01:00 UTC on the last Sunday of October. Closed-form, ~50x faster than Intl; verified against Intl in tests.
 * (If the EU ever abolishes the clock change, update here.)
 */
const dstWindow = new Map<number, [number, number]>();
function lastSunday1amUtc(year: number, monthIndex: number): number {
  const last = new Date(Date.UTC(year, monthIndex + 1, 0));
  return Date.UTC(year, monthIndex, last.getUTCDate() - last.getUTCDay(), 1);
}
function berlinOffsetMs(utcMs: number): number {
  const year = new Date(utcMs).getUTCFullYear();
  let w = dstWindow.get(year);
  if (!w) {
    w = [lastSunday1amUtc(year, 2), lastSunday1amUtc(year, 9)];
    dstWindow.set(year, w);
  }
  return utcMs >= w[0] && utcMs < w[1] ? 7_200_000 : 3_600_000;
}

const two = (n: number) => (n < 10 ? "0" + n : String(n));

export function localParts(d: Date): LocalParts {
  const ms = d.getTime();
  const t = new Date(ms + berlinOffsetMs(ms));
  return {
    date: `${t.getUTCFullYear()}-${two(t.getUTCMonth() + 1)}-${two(t.getUTCDate())}`,
    day: DAY_BY_UTC_INDEX[t.getUTCDay()],
    minutes: t.getUTCHours() * 60 + t.getUTCMinutes(),
  };
}

export function prevDay(day: Day): Day {
  return DAYS[(DAYS.indexOf(day) + 6) % 7];
}

export function addDaysISO(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function hhmmToMinutes(s: string): number {
  const m = /^(\d{1,2}):?(\d{2})?$/.exec(s.trim());
  if (!m) return 0;
  return Math.min(24 * 60, Number(m[1]) * 60 + Number(m[2] ?? 0));
}

/** Convert a Berlin-local date + "HH:MM" to a UTC Date (handles DST). */
export function berlinToDate(date: string, hhmm = "00:00"): Date {
  const [h, m] = hhmm.split(":").map(Number);
  // Start with the naive UTC guess, then correct by the zone offset at that instant (twice for DST edges).
  let guess = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), h, m || 0);
  for (let i = 0; i < 2; i++) {
    const p = localParts(new Date(guess));
    const want = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), h, m || 0);
    const got = Date.UTC(+p.date.slice(0, 4), +p.date.slice(5, 7) - 1, +p.date.slice(8, 10)) + p.minutes * 60000;
    guess += want - got;
  }
  return new Date(guess);
}

/** Parse a validFrom/validTo value: "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM". */
export function parseBerlin(value: string, endOfDay = false): Date | null {
  const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(value);
  if (!m) return null;
  if (m[2]) return berlinToDate(m[1], m[2]);
  return endOfDay ? berlinToDate(addDaysISO(m[1], 1), "00:00") : berlinToDate(m[1], "00:00");
}
