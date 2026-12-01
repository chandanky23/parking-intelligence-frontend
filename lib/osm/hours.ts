/**
 * Reads the subset of OpenStreetMap's opening_hours notation that parking tags use, e.g.
 *   "Mo-Sa 00:00-09:00,22:00-24:00; Su"      "Mo-Fr 09:00-20:00; Sa 09:00-18:00; PH off"
 * Returns null for anything it does not fully understand, so callers can flag the data as uncertain
 * instead of guessing.
 */
import type { Day, TimeWindow } from "@/lib/rules/types";

export type Interval = [number, number]; // minutes since midnight, 0..1440
export interface Schedule {
  days: Record<Day, Interval[]>;
  /** Public holidays: null = same as the weekday; otherwise their own intervals. */
  ph: Interval[] | null;
}

export const DAY_LIST: Day[] = ["mo", "tu", "we", "th", "fr", "sa", "su"];
const TOKEN: Record<string, Day> = { mo: "mo", tu: "tu", we: "we", th: "th", fr: "fr", sa: "sa", su: "su" };

const emptyDays = (): Record<Day, Interval[]> => ({ mo: [], tu: [], we: [], th: [], fr: [], sa: [], su: [] });

export function mergeIntervals(list: Interval[]): Interval[] {
  const s = list.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out: Interval[] = [];
  for (const [a, b] of s) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

export function complement(list: Interval[]): Interval[] {
  const out: Interval[] = [];
  let cur = 0;
  for (const [a, b] of mergeIntervals(list)) {
    if (a > cur) out.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (cur < 1440) out.push([cur, 1440]);
  return out;
}

const mins = (t: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return v <= 1440 && Number(m[2]) < 60 ? v : null;
};

function parseDays(part: string): { days: Day[]; ph: boolean } | null {
  const days: Day[] = [];
  let ph = false;
  for (const raw of part.split(",")) {
    const item = raw.trim().toLowerCase();
    if (!item) continue;
    if (item === "ph") { ph = true; continue; }
    const range = /^([a-z]{2})\s*-\s*([a-z]{2})$/.exec(item);
    if (range) {
      const a = TOKEN[range[1]], b = TOKEN[range[2]];
      if (!a || !b) return null;
      let i = DAY_LIST.indexOf(a);
      const end = DAY_LIST.indexOf(b);
      for (let guard = 0; guard < 8; guard++) {
        days.push(DAY_LIST[i]);
        if (i === end) break;
        i = (i + 1) % 7;
      }
      continue;
    }
    if (TOKEN[item]) { days.push(TOKEN[item]); continue; }
    return null; // sunrise, week numbers, months, "sh", ...
  }
  return { days, ph };
}

export function parseHours(spec: string): Schedule | null {
  const s = spec.trim();
  if (!s) return null;
  const sched: Schedule = { days: emptyDays(), ph: null };
  if (/^24\/7$/i.test(s)) {
    for (const d of DAY_LIST) sched.days[d] = [[0, 1440]];
    return sched;
  }
  // For each day: where its (final) overnight interval ends in the next morning; applied after all rules.
  const overnightEnd: Record<Day, number> = { mo: 0, tu: 0, we: 0, th: 0, fr: 0, sa: 0, su: 0 };
  // rules are separated by ";" or by a comma after a time that is followed by a weekday ("Mo-Fr 09:00-20:00, Sa 09:00-18:00")
  for (const rule of s.split(/;|(?<=\d),\s*(?=[A-Za-z])/).map((r) => r.trim()).filter(Boolean)) {
    const firstDigit = rule.search(/\d/);
    let daysPart = firstDigit >= 0 ? rule.slice(0, firstDigit) : rule;
    const timesPart = firstDigit >= 0 ? rule.slice(firstDigit) : "";
    let off = false;
    if (/\boff\s*$/i.test(daysPart)) { off = true; daysPart = daysPart.replace(/\boff\s*$/i, ""); }
    if (/\boff\b/i.test(timesPart)) return null;
    const parsed = daysPart.trim() ? parseDays(daysPart.trim()) : { days: [...DAY_LIST], ph: false };
    if (!parsed) return null;

    let intervals: Interval[];
    let overnight = 0;
    if (off) intervals = [];
    else if (!timesPart) intervals = [[0, 1440]];
    else {
      intervals = [];
      for (const t of timesPart.split(",")) {
        const m = /^\s*(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s*$/.exec(t);
        if (!m) return null;
        const a = mins(m[1]), b = mins(m[2]);
        if (a === null || b === null) return null;
        if (b > a) intervals.push([a, b]);
        else if (b < a) {
          // overnight: runs to the end of the day and continues after midnight (applied after all rules)
          intervals.push([a, 1440]);
          overnight = Math.max(overnight, b);
        } else return null;
      }
    }
    for (const d of parsed.days) {
      sched.days[d] = intervals.map((x) => [...x] as Interval);
      overnightEnd[d] = overnight;
    }
    if (parsed.ph) sched.ph = intervals.map((x) => [...x] as Interval);
  }
  for (const d of DAY_LIST) {
    if (overnightEnd[d] > 0) {
      const next = DAY_LIST[(DAY_LIST.indexOf(d) + 1) % 7];
      sched.days[next] = [...sched.days[next], [0, overnightEnd[d]]];
    }
  }
  for (const d of DAY_LIST) sched.days[d] = mergeIntervals(sched.days[d]);
  if (sched.ph) sched.ph = mergeIntervals(sched.ph);
  return sched;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const fmtMin = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

/** Group identical intervals across days into engine time windows. */
export function toWindows(days: Record<Day, Interval[]>, excludeHolidays = false): TimeWindow[] {
  const groups = new Map<string, { iv: Interval; days: Day[] }>();
  for (const d of DAY_LIST) {
    for (const iv of days[d]) {
      const key = `${iv[0]}-${iv[1]}`;
      const g = groups.get(key) ?? { iv, days: [] };
      g.days.push(d);
      groups.set(key, g);
    }
  }
  return [...groups.values()].map((g) => ({
    days: g.days,
    from: fmtMin(g.iv[0]),
    to: fmtMin(g.iv[1]),
    ...(excludeHolidays ? { excludeHolidays: true } : {}),
  }));
}

/** "value @ (condition); value2 @ (condition2)" as used by *:conditional tags. */
export function parseConditional(value: string): { value: string; cond: string }[] | null {
  const items: string[] = [];
  let depth = 0, cur = "";
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === ";" && depth === 0) { items.push(cur); cur = ""; } else cur += ch;
  }
  if (cur.trim()) items.push(cur);
  const out: { value: string; cond: string }[] = [];
  for (const it of items) {
    const m = /^\s*([^@]+?)\s*@\s*\(?([\s\S]*?)\)?\s*$/.exec(it);
    if (!m) return null;
    out.push({ value: m[1].trim().toLowerCase(), cond: m[2].trim() });
  }
  return out.length ? out : null;
}
