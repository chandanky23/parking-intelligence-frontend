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

export interface LocalParts {
  /** YYYY-MM-DD in Berlin */
  date: string;
  day: Day;
  /** minutes since local midnight */
  minutes: number;
}

export function localParts(d: Date): LocalParts {
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(d)) p[part.type] = part.value;
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    day: WD[p.weekday],
    minutes: Number(p.hour) * 60 + Number(p.minute),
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
