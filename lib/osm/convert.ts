/**
 * OpenStreetMap parking tags → our rule format (Regulation[]), so the same engine that powers the scanner can answer
 * "can I park here at this time?" for streets. Anything we cannot read confidently goes to `unsure` (raw tag text)
 * instead of being guessed.
 */
import type { Regulation, TimeWindow } from "@/lib/rules/types";
import { complement, DAY_LIST, parseConditional, parseHours, toWindows, type Schedule } from "./hours";

export type SideType = "lane" | "street_side" | "on_kerb" | "half_on_kerb" | "separate" | "no" | "none" | "bay" | "marked" | "unknown";
/** "no" = a mapped ban (no parking / no stopping); "none" = parking:…=no, i.e. no parking space is mapped (not necessarily a legal ban); "bay" = resolved from a separately mapped bay area. */
export interface SideInfo {
  side: "left" | "right";
  type: SideType;
  orientation?: string;
  zone?: string;
  /** the raw fee tag ("yes"/"no") when present: lets the build tell "free" from "unknown" */
  fee?: string;
  regs: Regulation[];
  /** raw tag text we could not interpret */
  unsure: string[];
}
export interface WayInfo {
  name?: string;
  sides: SideInfo[];
  legacy?: boolean;
}

type Get = (suffix: string) => string | undefined;

const RESTRICTION: Record<string, Regulation["kind"]> = {
  no_stopping: "no_stopping",
  no_standing: "no_parking",
  no_parking: "no_parking",
  loading_only: "loading_only",
  disabled: "disabled_only",
};

const phOff = (s: Schedule) => s.ph !== null && s.ph.length === 0;
const phDiffers = (s: Schedule) => s.ph !== null && s.ph.length > 0;

/** minutes from "2 hours", "30 minutes", "1 day"; null if unclear (bare numbers are ambiguous) */
export function parseMaxstay(v: string): number | null {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(h|hour|hours|min|mins|minute|minutes|day|days)\s*$/i.exec(v);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  const unit = m[2].toLowerCase();
  return Math.round(n * (unit.startsWith("h") ? 60 : unit.startsWith("d") ? 1440 : 1));
}

export function rulesFrom(get: Get, type: SideType): { regs: Regulation[]; zone?: string; orientation?: string; fee?: string; unsure: string[] } {
  const unsure: string[] = [];
  const regs: Regulation[] = [];
  const zone = get("zone")?.trim() || undefined;
  const orientation = get("orientation");

  if (type === "no") return { regs: [{ kind: "no_parking" }], zone, orientation, unsure };
  if (type === "separate" || type === "none") return { regs: [], zone, orientation, unsure };

  // ── restrictions (no parking / no stopping / loading only …)
  const restr = get("restriction");
  if (restr) {
    const kind = RESTRICTION[restr.trim().toLowerCase()];
    if (kind) regs.push({ kind });
    else unsure.push(`restriction=${restr}`);
  }
  const restrCond = get("restriction:conditional");
  if (restrCond) {
    const items = parseConditional(restrCond);
    let ok = !!items;
    // "no_parking @ (09:00-24:00); none @ residents": parking is not allowed at those times except for residents of the zone,
    // i.e. a residents-only rule (not a ban for everybody)
    const residentsFree = !!items?.some((x) => x.value === "none" && /^residents?$/i.test(x.cond));
    for (const it of (items ?? []).filter((x) => !(residentsFree && x.value === "none" && /^residents?$/i.test(x.cond)))) {
      const kind = RESTRICTION[it.value];
      const sched = parseHours(it.cond);
      if (!kind || !sched || phDiffers(sched)) { ok = false; break; }
      const when = toWindows(sched.days, phOff(sched));
      if (residentsFree && kind === "no_parking") regs.push({ kind: "residents_only", when, ...(zone ? { permitZone: zone } : {}) });
      else regs.push({ kind, when });
    }
    if (!ok) unsure.push(`restriction:conditional=${restrCond}`);
  }

  // ── fee: paid always / paid only at certain times
  let paid: TimeWindow[] | "always" | null = null;
  const fee = get("fee")?.trim().toLowerCase();
  if (fee === "yes") paid = "always";
  const feeCond = get("fee:conditional");
  if (feeCond) {
    const items = parseConditional(feeCond);
    const it = items && items.length === 1 ? items[0] : null;
    const sched = it ? parseHours(it.cond) : null;
    if (!it || !sched || (it.value !== "yes" && it.value !== "no") || phDiffers(sched)) {
      unsure.push(`fee:conditional=${feeCond}`);
    } else if (it.value === "no" && fee !== "no") {
      // free during the stated times, paid otherwise
      const perDay = Object.fromEntries(DAY_LIST.map((d) => [d, complement(sched.days[d])])) as Schedule["days"];
      const w = toWindows(perDay, phOff(sched) || (sched.ph !== null && sched.ph.length === 0));
      // free all day on public holidays (when listed) means paid windows skip holidays
      const holidaysFree = sched.ph !== null && complement(sched.ph).length === 0;
      paid = w.length ? toWindows(perDay, holidaysFree) : null;
    } else if (it.value === "yes") {
      const w = toWindows(sched.days, phOff(sched));
      paid = w.length ? w : null;
    }
  }

  // ── max stay
  let maxStay: number | undefined;
  const ms = get("maxstay");
  if (ms) {
    const v = parseMaxstay(ms);
    if (v) maxStay = v;
    else unsure.push(`maxstay=${ms}`);
  }
  if (get("maxstay:conditional")) unsure.push(`maxstay:conditional=${get("maxstay:conditional")}`);

  if (paid) {
    regs.push({
      kind: "paid",
      ...(paid === "always" ? {} : { when: paid }),
      ...(maxStay ? { maxStayMinutes: maxStay } : {}),
      ...(zone ? { exemptions: ["residents" as const], permitZone: zone } : {}),
    });
  } else if (maxStay) {
    regs.push({ kind: "max_stay", maxStayMinutes: maxStay });
  }

  // ── access
  const access = get("access")?.trim().toLowerCase();
  if (access === "residents" || access === "permit") regs.push({ kind: "residents_only", ...(zone ? { permitZone: zone } : {}) });
  else if (access === "private" || access === "customers") {
    // not a parking ban: private / customer parking is simply not for public use. query.ts shows it as "private" (slate), never as free.
    unsure.push(`access=${access}`);
  } else if (access && access !== "yes" && access !== "public") unsure.push(`access=${access}`);
  if (get("access:conditional")) unsure.push(`access:conditional=${get("access:conditional")}`);

  return { regs, zone, orientation, fee: fee || undefined, unsure };
}

const TYPES: Record<string, SideType> = {
  lane: "lane", street_side: "street_side", on_kerb: "on_kerb", half_on_kerb: "half_on_kerb",
  separate: "separate", no: "none", marked: "marked", yes: "marked",
};

/** Tags of a street (way) → what applies on its left and right side. */
export function convertWay(tags: Record<string, string>): WayInfo {
  const hasNew = ["parking:both", "parking:left", "parking:right"].some((k) => k in tags);
  const hasLegacy = Object.keys(tags).some((k) => k.startsWith("parking:lane:"));
  const out: WayInfo = { name: tags.name, sides: [] };
  if (!hasNew) {
    if (hasLegacy) out.legacy = true;
    return out;
  }
  for (const side of ["left", "right"] as const) {
    const raw = tags[`parking:${side}`] ?? tags["parking:both"];
    if (raw === undefined) continue;
    const get: Get = (suffix) => tags[`parking:${side}:${suffix}`] ?? tags[`parking:both:${suffix}`];
    const v = raw.trim().toLowerCase();
    const type: SideType = v === "no_parking" || v === "no_stopping" ? "no" : TYPES[v] ?? "unknown";
    const r = rulesFrom(get, type);
    // a main value of no_stopping/no_parking is itself a restriction
    if (v === "no_stopping") r.regs = [{ kind: "no_stopping" }];
    out.sides.push({ side, type, orientation: r.orientation, zone: r.zone, fee: r.fee, regs: r.regs, unsure: r.unsure });
  }
  return out;
}

export type LotKind = "garage" | "lot" | "bay";
export interface LotInfo {
  kind: LotKind;
  type: string;
  name?: string;
  capacity?: number;
  hours?: string;
  zone?: string;
  fee?: string;
  regs: Regulation[];
  unsure: string[];
}

/** amenity=parking features: garages, car parks, and street bays mapped as separate areas. */
/** A mapped height limit in metres: "2", "2.1", "1,9 m", "2m". Anything else (feet, "default", ranges) -> undefined, never guessed. */
export function parseMaxHeight(v: string | undefined): number | undefined {
  const m = /^\s*(\d(?:[.,]\d{1,2})?)\s*m?\s*$/i.exec(v ?? "");
  if (!m) return undefined;
  const n = Number(m[1].replace(",", "."));
  return n >= 1.5 && n <= 5 ? n : undefined;
}

export function convertLot(tags: Record<string, string>): LotInfo {
  const type = tags.parking ?? "unspecified";
  const kind: LotKind = type === "multi-storey" || type === "underground" ? "garage" : type === "surface" || type === "unspecified" ? "lot" : "bay";
  const get: Get = (suffix) => tags[suffix];
  const r = rulesFrom(get, "marked");
  const cap = Number(tags.capacity);
  return {
    kind,
    type,
    name: tags.name,
    capacity: Number.isFinite(cap) && cap > 0 ? cap : undefined,
    hours: tags.opening_hours,
    zone: r.zone,
    fee: r.fee,
    regs: r.regs,
    unsure: r.unsure,
  };
}
