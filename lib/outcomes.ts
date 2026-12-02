import { z } from "zod";

/**
 * What a driver tells us after looking for a spot. Short fixed choices; the free text is optional, short and never shown to others.
 * No coordinates and no tracks: only the street (our map id) and its side.
 */
export const OUTCOME = z.object({
  place: z.string().regex(/^[a-z0-9_-]{1,24}$/),
  side: z.enum(["l", "r"]).nullable(),
  found: z.enum(["yes", "no"]),
  /** the driver answered the question, or we asked because they drove away again */
  via: z.enum(["prompt", "left"]),
  waitedS: z.number().int().min(0).max(3600),
  /** other free spots the driver saw: none / 1-2 / 3-5 / 6 or more */
  spotsSeen: z.enum(["none", "few", "some", "many"]).optional(),
  reason: z.enum(["full", "ban", "paid", "residents", "blocked", "far", "changed"]).optional(),
  kind: z.enum(["car", "disabled", "ev", "other"]).optional(),
  note: z.string().trim().max(140).optional(),
});
export type Outcome = z.infer<typeof OUTCOME>;

/** Show a street's statistics only from this many answers on. */
export const MIN_ANSWERS = 5;

export interface OutcomeStats { n: number; yes: number }

/** "4 of 5 found a spot" as a share, or null while there are too few answers to say anything. */
export function summarize(rows: { found: string }[]): OutcomeStats | null {
  if (rows.length < MIN_ANSWERS) return null;
  return { n: rows.length, yes: rows.filter((r) => r.found === "yes").length };
}
