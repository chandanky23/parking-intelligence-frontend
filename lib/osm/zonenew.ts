/** New parking zones: the official zone list says since when each zone is managed. */

export interface ZoneRow { no: string; since?: string }

/** "01.06.2026", "ab 01.12.24" -> "2026-06-01"; "vor 2019" and anything else -> null. */
export function parseSince(s: string | undefined): string | null {
  const m = /(\d{1,2})\.(\d{1,2})\.(\d{2,4})/.exec(s ?? "");
  if (!m) return null;
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const mo = Number(m[2]), d = Number(m[1]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (y < 1990 || y > 2100 || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null; // not a real date
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export interface ZoneNotice { kind: "new" | "soon"; date: string }

/**
 * A zone that started in the last `windowDays` days, or starts within the next `windowDays`.
 * Zone numbers repeat across districts: when the rows with this number disagree on the date we say nothing.
 */
export function zoneNotice(zones: ZoneRow[], no: string | undefined, todayISO: string, windowDays = 180): ZoneNotice | null {
  if (!no) return null;
  const dates = new Set(zones.filter((z) => z.no === no).map((z) => parseSince(z.since)));
  if (dates.size !== 1) return null;
  const date = [...dates][0];
  if (!date) return null;
  const delta = days(date, todayISO); // positive: started that many days ago
  if (delta >= 0 && delta <= windowDays) return { kind: "new", date };
  if (delta < 0 && -delta <= windowDays) return { kind: "soon", date };
  return null;
}
