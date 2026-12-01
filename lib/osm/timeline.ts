/** The "today" strip: what applies on each street side across one Berlin day, from the same rules engine as the map. */
import type { DriverProfile } from "@/lib/rules/types";
import { berlinToDate } from "@/lib/rules/time";
import { answerSides, type WayRec } from "./query";
import { classify, type ParkClass } from "./style";

export interface Segment { from: number; to: number; cls: ParkClass }

export const SLOT_MIN = 15;
const SLOTS = (24 * 60) / SLOT_MIN;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Both sides of a way for one Berlin date (YYYY-MM-DD), evaluated every 15 minutes. Segments tile 0-1440 exactly. */
export function wayTimelines(way: WayRec, date: string, profile: DriverProfile = {}): Record<"l" | "r", Segment[]> {
  const out: Record<"l" | "r", Segment[]> = { l: [], r: [] };
  for (let i = 0; i < SLOTS; i++) {
    const from = i * SLOT_MIN;
    // on a DST day some wall-clock slots do not exist or repeat; the slot index still defines the tile
    const answers = answerSides(way, berlinToDate(date, hhmm(from)), profile);
    for (const a of answers) {
      const segs = out[a.side];
      const cls = classify(a);
      const last = segs[segs.length - 1];
      if (last && last.cls === cls) last.to = from + SLOT_MIN;
      else segs.push({ from, to: from + SLOT_MIN, cls });
    }
  }
  return out;
}

/** Timeline of one side (empty when the way has no such side). */
export function sideTimeline(way: WayRec, side: "l" | "r", date: string, profile: DriverProfile = {}): Segment[] {
  return wayTimelines(way, date, profile)[side];
}

/** A lone "none" or "unclear" segment carries no information beyond the side's text. */
export function isInformative(segs: Segment[]): boolean {
  return !(segs.length === 1 && (segs[0].cls === "none" || segs[0].cls === "unclear"));
}

/** Words for screen readers, e.g. "Today: paid 09:00-22:00, otherwise free". */
export function summarize(segs: Segment[], day: string, label: (c: ParkClass) => string, otherwise: string, allDay: string): string {
  if (segs.length === 1) return `${day}: ${label(segs[0].cls)} ${allDay}`;
  const len = new Map<ParkClass, number>();
  for (const s of segs) len.set(s.cls, (len.get(s.cls) ?? 0) + s.to - s.from);
  // "otherwise" is the free class when there is one (that is what reads naturally), else the longest
  const ranked = [...len.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
  const main = ranked.find((c) => c === "free" || c === "free_assumed") ?? ranked[0];
  const parts = segs.filter((s) => s.cls !== main).map((s) => `${label(s.cls)} ${hhmm(s.from)}-${hhmm(s.to)}`);
  return `${day}: ${parts.join(", ")}, ${otherwise} ${label(main)}`;
}
