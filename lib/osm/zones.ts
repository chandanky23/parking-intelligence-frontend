/** Berlin's official parking-zone data (gdi.berlin.de WFS, dl-de/zero-2.0): hours, price, zone number. */
import type { Day, TimeWindow } from "@/lib/rules/types";
import { DAY_LIST, mergeIntervals, type Interval } from "./hours";

const DE: Record<string, Day> = { mo: "mo", di: "tu", mi: "we", do: "th", fr: "fr", sa: "sa", so: "su" };
const empty = (): Record<Day, Interval[]> => ({ mo: [], tu: [], we: [], th: [], fr: [], sa: [], su: [] });

/** "Mo-Sa 9-22 Uhr", "Mo-Fr 9-20 Uhr / Sa 9-18 Uhr" → per-day intervals. Special cases (e.g. "Advents-Sa") go to `unsure`. */
export function parseZoneTimes(text: string): { days: Record<Day, Interval[]>; unsure: string[]; /** extra Saturday hours in Advent ("Advents-Sa 9-17 Uhr") */ advent?: Interval } | null {
  const days = empty();
  const unsure: string[] = [];
  let advent: Interval | undefined;
  let any = false;
  // The official strings contain typos; normalise the known ones before reading:
  //  "…Uhr Mo-Sa …" glued together, "Mo-Sa, 9-22 Uhr" / "Mo-Sa / 9-20 Uhr" (separator between days and hours)
  const cleaned = text
    .replace(/uhr(?=[A-Za-z])/gi, "Uhr/")
    .replace(/(mo|di|mi|do|fr|sa|so)\s*[,\/]\s*(?=\d)/gi, "$1 ");
  for (const raw of cleaned.split(/[\/;,]/)) {
    const seg = raw.trim();
    if (!seg) continue;
    const adv = /^advents-?\s*(?:sa|samstag)\s+(\d{1,2})(?::(\d{2}))?\s*-\s*(\d{1,2})(?::(\d{2}))?(?:\s*uhr)?$/i.exec(seg);
    if (adv) {
      const f = Number(adv[1]) * 60 + Number(adv[2] ?? 0), t = Number(adv[3]) * 60 + Number(adv[4] ?? 0);
      if (t > f && t <= 1440) { advent = [f, t]; any = true; } else unsure.push(seg);
      continue;
    }
    const m = /^(mo|di|mi|do|fr|sa|so)(?:\s*-\s*(mo|di|mi|do|fr|sa|so))?\s+(\d{1,2})(?::(\d{2}))?\s*-\s*(\d{1,2})(?::(\d{2}))?(?:\s*uhr)?$/i.exec(seg);
    if (!m) { unsure.push(seg); continue; }
    const a = DE[m[1].toLowerCase()], b = DE[(m[2] ?? m[1]).toLowerCase()];
    const from = Number(m[3]) * 60 + Number(m[4] ?? 0), to = Number(m[5]) * 60 + Number(m[6] ?? 0);
    if (to <= from || to > 1440) { unsure.push(seg); continue; }
    let i = DAY_LIST.indexOf(a);
    for (let g = 0; g < 8; g++) {
      days[DAY_LIST[i]] = mergeIntervals([...days[DAY_LIST[i]], [from, to]]);
      if (DAY_LIST[i] === b) break;
      i = (i + 1) % 7;
    }
    any = true;
  }
  return any ? { days, unsure, ...(advent ? { advent } : {}) } : null;
}

/** "4,00 Euro" → [4]; "3,00 bzw. 4,00 Euro" → [3, 4] */
export function parsePrice(text: string | null | undefined): number[] {
  return [...(text ?? "").matchAll(/(\d+(?:[.,]\d+)?)/g)].map((m) => Number(m[1].replace(",", ".")));
}

export function windowsToDays(windows: TimeWindow[]): Record<Day, Interval[]> {
  const days = empty();
  const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
  for (const w of windows) for (const d of w.days) days[d] = mergeIntervals([...days[d], [mins(w.from), mins(w.to)]]);
  return days;
}

/** Compare Monday–Saturday schedules (official data does not describe Sundays/holidays). */
export function sameMonSat(a: Record<Day, Interval[]>, b: Record<Day, Interval[]>): boolean {
  return (["mo", "tu", "we", "th", "fr", "sa"] as Day[]).every((d) => JSON.stringify(mergeIntervals(a[d])) === JSON.stringify(mergeIntervals(b[d])));
}

export const normZone = (z: string | undefined | null) => (z ?? "").replace(/\D/g, "");
