/**
 * "Why is this red?": a plain-language reason for one street side, built only from the rules engine's verdict and the
 * regulations on the record (no AI). Also the two source lines: what each data source says when they disagree, and where
 * the rule comes from. Texts live in lib/content/why.ts.
 */
import { WHY } from "@/lib/content/why";
import { fmt, type Locale } from "@/lib/i18n/config";
import { inWindow } from "@/lib/rules/evaluate";
import { localParts } from "@/lib/rules/time";
import { DAYS, type Regulation, type RegulationKind, type TimeWindow } from "@/lib/rules/types";
import type { SideAnswer } from "./query";

type RuleKind = keyof typeof WHY.en.rule;
const RULE_KINDS = new Set<string>(Object.keys(WHY.en.rule));
const isRule = (k: string | undefined): k is RuleKind => !!k && RULE_KINDS.has(k);

/** "Mo-Fr 09:00-20:00; Sa 09:00-18:00" (consecutive days are joined, 00:00-24:00 reads "all day"). */
export function formatWindows(ws: TimeWindow[], lang: Locale): string {
  const w = WHY[lang];
  const out: string[] = [];
  // windows on the same days are listed once: "Mon-Fri 06:00-13:00, 19:00-20:00"
  const byDays = new Map<string, TimeWindow[]>();
  for (const win of ws) {
    const key = DAYS.filter((d) => win.days.includes(d)).join() + (win.adventOnly ? "|advent" : "");
    byDays.set(key, [...(byDays.get(key) ?? []), win]);
  }
  const merged = [...byDays.values()].map((g) => ({ ...g[0], times: g.map((x) => (x.from === x.to || (x.from === "00:00" && x.to === "24:00") ? w.allDay : `${x.from}-${x.to}`)) }));
  for (const win of merged.slice(0, 4)) {
    const idx = DAYS.map((d, i) => (win.days.includes(d) ? i : -1)).filter((i) => i >= 0);
    const runs: number[][] = [];
    for (const i of idx) {
      const last = runs[runs.length - 1];
      if (last && last[last.length - 1] === i - 1) last.push(i); else runs.push([i]);
    }
    const days = win.adventOnly ? w.advent : runs.map((r) => (r.length === 1 ? w.days[r[0]] : `${w.days[r[0]]}-${w.days[r[r.length - 1]]}`)).join(", ");
    const time = win.times.join(", ");
    out.push(days ? `${days} ${time}` : time);
  }
  if (merged.length > 4) out.push("…");
  return out.join("; ");
}

const activeAt = (r: Regulation, at: Date) => !r.when?.length || r.when.some((x) => inWindow(x, localParts(at)));

export interface SideWhy {
  /** the one-sentence reason (without the "Why" label), only for red / residents / unclear sides */
  text: string | null;
  /** what each source says, when they disagree */
  conflict: string | null;
  /** where the rule comes from */
  source: string;
  kind: RegulationKind | "private" | "loading_hours" | "conflict_free" | null;
}

/** `now` = the real current time: "in effect now" is only said when the selected time `at` is that moment (within 2 minutes). */
export function explainSide(a: SideAnswer, at: Date, lang: Locale, now: Date = at): SideWhy {
  const w = WHY[lang];
  const official = a.rec.s === "official" || !!a.rec.x || !!a.rec.eur?.length;
  const source = official ? w.sourceBoth : w.sourceOsm;
  const conflict = a.conflict ? conflictLine(a, lang) : null;

  if (a.weak) {
    const noAccess = a.rec.u?.includes("access=no");
    const text = a.weak === "private" ? (noAccess ? w.weakNoAccess : w.weakPrivate) : a.weak === "conflict_free" ? w.weakConflict : w.weakLoading;
    return { text, conflict, source, kind: a.weak === "conflict_free" ? "conflict_free" : a.weak };
  }
  const v = a.verdict;
  if (!v || a.noSpaceMapped) return { text: null, conflict, source, kind: null };
  if (v.status === "unclear") return { text: w.unknown, conflict, source, kind: null };
  if (v.status !== "not_allowed" && v.status !== "residents_only") return { text: null, conflict, source, kind: null };

  const kind = v.driver;
  if (!isRule(kind)) return { text: w.unknown, conflict, source, kind: null };
  const regs = a.regs.filter((r) => r.kind === kind);
  const reg = regs.find((r) => activeAt(r, at)) ?? regs[0];
  let text: string = w.rule[kind];
  if (kind === "residents_only") {
    const zone = reg?.permitZone ?? a.zone;
    text = fmt(text, { zone: zone ? fmt(w.residentsZone, { zone }) : "" });
  }
  if (reg?.when?.length) {
    text += ` ${fmt(w.applies, { when: formatWindows(reg.when, lang) })} ${activeAt(reg, at) ? (Math.abs(at.getTime() - now.getTime()) <= 120_000 ? w.appliesNow : w.appliesAt) : w.appliesLater}`;
  } else {
    text += ` ${fmt(w.applies, { when: w.appliesAllDay })}`;
  }
  return { text, conflict, source, kind };
}

/** "OpenStreetMap says: … The official Berlin zone data says: … We show the stricter one. Check the sign on site." (null when we cannot name both sides) */
export function conflictLine(a: SideAnswer, lang: Locale): string | null {
  const w = WHY[lang];
  const rec = a.rec;
  const kindsSeen = new Set<string>();
  const osm: string[] = [];
  for (const r of rec.r) {
    if (isRule(r.kind) && !kindsSeen.has(r.kind)) { kindsSeen.add(r.kind); osm.push(w.short[r.kind]); }
  }
  if (a.weak === "private") osm.push(a.rec.u?.includes("access=no") ? w.short.noAccess : w.short.private);
  let officialWin: TimeWindow[] | undefined;
  if (rec.x === 2) {
    if (a.weak !== "private") osm.push(w.short.free); // fee=no next to "private" reads oddly and says nothing about the access
    officialWin = rec.ro;
  } else {
    officialWin = rec.r.find((r) => r.kind === "paid")?.when;
    osm.push(rec.ro?.length ? fmt(w.short.paid, { when: formatWindows(rec.ro, lang) }) : w.short.paidNoHours);
  }
  if (!officialWin?.length) return null;
  const zone = a.zone ? fmt(w.zone, { zone: a.zone }) : "";
  return [
    fmt(w.osmSays, { what: osm.join(", ") }),
    fmt(w.officialSays, { when: formatWindows(officialWin, lang), zone }),
    // "stricter" only when that is what we show: not on sides we show as unclear
    rec.x === 1 && !rec.ro?.length ? w.official : a.weak ? null : w.stricter,
    w.check,
  ].filter(Boolean).join(" ");
}
