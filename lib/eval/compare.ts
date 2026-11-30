/**
 * Accuracy scoring for the sign scanner.
 * Two views of "correct":
 *  - verdictAgree: does the final parking answer match at several moments and for several driver profiles?
 *    (this is what users experience, and it is robust to equivalent ways of writing the same rule)
 *  - regsExact: do the extracted rules match field by field? (stricter; useful for debugging the reader)
 */
import { evaluate } from "@/lib/rules/evaluate";
import { berlinToDate } from "@/lib/rules/time";
import type { DriverProfile, ReadingKind, Regulation, SignReading, TimeWindow } from "@/lib/rules/types";

export type IgnoreField = "when" | "validity" | "exemptions" | "permitZone" | "maxStay";

export interface Expected {
  kind: ReadingKind;
  regulations: Regulation[];
  /** Fields not to compare for this case (e.g. when the sign leaves several valid readings). */
  ignore?: IgnoreField[];
}

export interface EvalCase {
  id: string;
  file: string;
  expect: Expected;
  tags?: string[];
  note?: string;
}

const INSTANTS = [
  berlinToDate("2026-11-30", "10:00"), // Monday morning
  berlinToDate("2026-11-30", "22:00"), // Monday evening
  berlinToDate("2026-12-05", "15:00"), // Saturday afternoon
  berlinToDate("2026-12-06", "03:00"), // Sunday night
  berlinToDate("2026-12-25", "12:00"), // public holiday (Friday)
];
const PROFILES: DriverProfile[] = [{}, { residentZone: "23", ev: true, disabledBadge: true }];

const pad = (n: number) => String(n).padStart(2, "0");
function normTime(s: string): string {
  const m = /^(\d{1,2}):?(\d{2})?$/.exec(s.trim());
  return m ? `${pad(Number(m[1]))}:${m[2] ?? "00"}` : s.trim();
}
const allDay = (w: TimeWindow) => w.days.length === 7 && normTime(w.from) === "00:00" && ["24:00", "00:00"].includes(normTime(w.to));

function key(r: Regulation, ignore: IgnoreField[]): string {
  const when = ignore.includes("when")
    ? ""
    : (r.when ?? [])
        .filter((w) => !allDay(w))
        .map((w) => `${[...w.days].sort().join("")}@${normTime(w.from)}-${normTime(w.to)}${w.excludeHolidays ? "X" : ""}${w.includeHolidays ? "I" : ""}`)
        .sort()
        .join("|");
  const parts = [r.kind, when];
  if (!ignore.includes("maxStay")) parts.push(String(r.maxStayMinutes ?? ""));
  if (!ignore.includes("exemptions")) parts.push([...(r.exemptions ?? [])].sort().join("+"));
  if (!ignore.includes("permitZone")) parts.push((r.permitZone ?? "").replace(/\D/g, ""));
  if (!ignore.includes("validity")) parts.push((r.validFrom ?? "").slice(0, 16), (r.validTo ?? "").slice(0, 16));
  return parts.join(" ¦ ");
}

/** parking_allowed is not a restriction; the reader may or may not list it, so it is never compared. */
const restrictive = (r: Regulation) => r.kind !== "parking_allowed";

export interface Score {
  kindOk: boolean;
  regsExact: boolean;
  missing: string[];
  extra: string[];
  verdictAgree: number;
  verdictChecks: number;
  /** correct = the final answer matches everywhere we looked */
  correct: boolean;
}

export function scoreReading(expected: Expected, actual: Pick<SignReading, "kind" | "regulations" | "confidence">): Score {
  const ignore = expected.ignore ?? [];
  const e = expected.regulations.filter(restrictive).map((r) => key(r, ignore));
  const a = actual.regulations.filter(restrictive).map((r) => key(r, ignore));
  const missing = e.filter((x) => !a.includes(x));
  const extra = a.filter((x) => !e.includes(x));

  let agree = 0, checks = 0;
  for (const profile of PROFILES) {
    for (const t of INSTANTS) {
      const ve = evaluate({ kind: expected.kind, regulations: expected.regulations, confidence: "high" }, t, profile);
      const va = evaluate({ kind: actual.kind, regulations: stripFields(actual.regulations, ignore), confidence: "high" }, t, profile);
      checks++;
      const sameLeave = (ve.leaveBy ?? "") === (va.leaveBy ?? "");
      if (ve.status === va.status && ve.canParkNow === va.canParkNow && (sameLeave || ignore.includes("when"))) agree++;
    }
  }
  const kindOk = expected.kind === actual.kind;
  return {
    kindOk,
    regsExact: missing.length === 0 && extra.length === 0,
    missing,
    extra,
    verdictAgree: agree / checks,
    verdictChecks: checks,
    correct: kindOk && agree === checks,
  };
}

/** For cases that ignore a field, neutralise it in the actual reading so the verdict comparison stays fair. */
function stripFields(regs: Regulation[], ignore: IgnoreField[]): Regulation[] {
  return regs.map((r) => (ignore.includes("when") ? { ...r, when: undefined } : r));
}
