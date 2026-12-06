import { z } from "zod";

/**
 * What a driver may share about a street: street id + side only, no coordinates, no history, no text.
 * "ticket" and the private note are never shared.
 *
 * - Lasting: sign differs from the map, machine broken, easy / hard to find a space (shown for weeks).
 * - Live: found a space just now, street is full, closed or roadworks (shown for hours, then forgotten).
 */
export const LASTING_TAGS = ["sign", "machine", "easy", "hard"] as const;
export const LIVE_TAGS = ["found", "full", "closed"] as const;
export const SHARED_TAGS = [...LASTING_TAGS, ...LIVE_TAGS] as const;
export type SharedTag = (typeof SHARED_TAGS)[number];
export type LiveTag = (typeof LIVE_TAGS)[number];

export const REPORT = z.object({
  place: z.string().regex(/^[a-z0-9_-]{1,24}$/),
  side: z.enum(["l", "r"]).nullable(),
  tag: z.enum(SHARED_TAGS),
});
export type Report = z.infer<typeof REPORT>;

/** Different devices needed before a report is shown to anyone: lasting ones need more, live ones are fresh and short-lived. */
export const MIN_LASTING = 3;
export const MIN_LIVE = 2;
/** How long a live report counts. */
export const LIVE_MS: Record<LiveTag, number> = { found: 45 * 60_000, full: 2 * 3_600_000, closed: 12 * 3_600_000 };
/** How far back lasting reports count. */
export const LASTING_MS = 90 * 86_400_000;

export type ReportCounts = Partial<Record<SharedTag, number>>;
export interface ReportRow { tag: string; visitor_day_hash?: string | null; created_at?: string; hour_berlin?: number | null }

const isLive = (t: string): t is LiveTag => (LIVE_TAGS as readonly string[]).includes(t);

/**
 * Counts per tag, only for tags with enough different devices, null when nothing may be shown.
 * One voice per device and day. Live reports expire, and a newer "found a space" cancels an older "full".
 */
export function summarizeReports(rows: ReportRow[], now = Date.now()): ReportCounts | null {
  const who = new Map<string, Set<string>>();
  const latest = new Map<string, number>();
  rows.forEach((r, i) => {
    if (!(SHARED_TAGS as readonly string[]).includes(r.tag)) return;
    const at = r.created_at ? Date.parse(r.created_at) : now;
    const age = now - at;
    if (age > (isLive(r.tag) ? LIVE_MS[r.tag] : LASTING_MS)) return;
    (who.get(r.tag) ?? who.set(r.tag, new Set()).get(r.tag)!).add(r.visitor_day_hash ?? `row${i}`);
    latest.set(r.tag, Math.max(latest.get(r.tag) ?? 0, at));
  });
  const out: ReportCounts = {};
  for (const [tag, set] of who) if (set.size >= (isLive(tag) ? MIN_LIVE : MIN_LASTING)) out[tag as SharedTag] = set.size;
  // the newer of "found a space" and "full" wins
  if (out.found && out.full) {
    if ((latest.get("found") ?? 0) >= (latest.get("full") ?? 0)) delete out.full; else delete out.found;
  }
  return Object.keys(out).length ? out : null;
}

/** "Usually easy / hard at this hour" from the easy/hard reports within an hour of now (Berlin time). */
export function usualAtHour(rows: ReportRow[], hour: number): "easy" | "hard" | null {
  const near = (h: number | null | undefined) => h !== null && h !== undefined && Math.min((h - hour + 24) % 24, (hour - h + 24) % 24) <= 1;
  const easy = new Set<string>(), hard = new Set<string>();
  rows.forEach((r, i) => {
    if (!near(r.hour_berlin)) return;
    const id = r.visitor_day_hash ?? `row${i}`;
    if (r.tag === "easy") easy.add(id);
    else if (r.tag === "hard") hard.add(id);
  });
  const n = easy.size + hard.size;
  if (n < MIN_LASTING) return null;
  if (easy.size / n >= 2 / 3) return "easy";
  if (hard.size / n >= 2 / 3) return "hard";
  return null;
}

/** The tags worth sharing out of what the driver ticked when ending a parking. */
export const sharable = (tags: string[]): SharedTag[] => LASTING_TAGS.filter((t) => tags.includes(t));
