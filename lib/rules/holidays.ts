/**
 * German public holidays (gesetzliche Feiertage), per federal state.
 * Tiny, dependency-free. Only holidays that can fall on Mon–Sat matter for parking,
 * so Easter/Whit Sunday are omitted (Sunday windows cover them).
 */

export type GermanState =
  | "BW" | "BY" | "BE" | "BB" | "HB" | "HH" | "HE" | "MV"
  | "NI" | "NW" | "RP" | "SL" | "SN" | "ST" | "SH" | "TH";

function easter(year: number): Date {
  // Anonymous Gregorian algorithm
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const plus = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

const cache = new Map<string, Map<string, string>>();

/** Map of YYYY-MM-DD → holiday name (German) for a year and state. */
let lastYear = NaN, lastState: GermanState | "" = "", lastMap: Map<string, string> | null = null;

export function holidays(year: number, state: GermanState = "BE"): Map<string, string> {
  if (year === lastYear && state === lastState && lastMap) return lastMap;
  const key = `${year}-${state}`;
  const hit = cache.get(key);
  if (hit) { lastYear = year; lastState = state; lastMap = hit; return hit; }

  const e = easter(year);
  const fixed = (m: number, d: number) => iso(new Date(Date.UTC(year, m - 1, d)));
  const in_ = (...states: GermanState[]) => states.includes(state);
  const h = new Map<string, string>();

  h.set(fixed(1, 1), "Neujahr");
  if (in_("BW", "BY", "ST")) h.set(fixed(1, 6), "Heilige Drei Könige");
  if (in_("BE", "MV")) h.set(fixed(3, 8), "Internationaler Frauentag");
  h.set(iso(plus(e, -2)), "Karfreitag");
  h.set(iso(plus(e, 1)), "Ostermontag");
  h.set(fixed(5, 1), "Tag der Arbeit");
  if (state === "BE" && year === 2025) h.set(fixed(5, 8), "Tag der Befreiung");
  h.set(iso(plus(e, 39)), "Christi Himmelfahrt");
  h.set(iso(plus(e, 50)), "Pfingstmontag");
  if (in_("BW", "BY", "HE", "NW", "RP", "SL")) h.set(iso(plus(e, 60)), "Fronleichnam");
  if (in_("SL", "BY")) h.set(fixed(8, 15), "Mariä Himmelfahrt"); // BY: most municipalities
  if (in_("TH")) h.set(fixed(9, 20), "Weltkindertag");
  h.set(fixed(10, 3), "Tag der Deutschen Einheit");
  if (in_("BB", "HB", "HH", "MV", "NI", "SN", "ST", "SH", "TH")) h.set(fixed(10, 31), "Reformationstag");
  if (in_("BW", "BY", "NW", "RP", "SL")) h.set(fixed(11, 1), "Allerheiligen");
  if (in_("SN")) {
    // Wednesday before 23 November
    const nov23 = new Date(Date.UTC(year, 10, 23));
    const back = ((nov23.getUTCDay() - 3 + 7) % 7) || 7;
    h.set(iso(plus(nov23, -back)), "Buß- und Bettag");
  }
  h.set(fixed(12, 25), "1. Weihnachtstag");
  h.set(fixed(12, 26), "2. Weihnachtstag");

  cache.set(key, h);
  return h;
}

/**
 * Saturdays in Advent: from the first Advent Sunday up to 24 December. The 4th Advent is the Sunday on or before 24 Dec,
 * the 1st is three weeks earlier. (Our reading of "Advents-Sa"; the official zone list does not define it.)
 */
export function isAdventSaturday(date: string): boolean {
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  if (day.getUTCDay() !== 6) return false;
  const christmasEve = new Date(Date.UTC(y, 11, 24));
  const fourth = new Date(christmasEve.getTime() - christmasEve.getUTCDay() * 86400000); // Sunday on or before 24 Dec
  const first = new Date(fourth.getTime() - 21 * 86400000);
  return day > first && day <= christmasEve;
}

export function isHoliday(date: string, state: GermanState = "BE"): string | undefined {
  return holidays(Number(date.slice(0, 4)), state).get(date);
}
