/**
 * Deterministic parking rules engine.
 * Given what the sign says (regulations), a moment in time and the driver's profile,
 * decide: can I park now, what do I need, until when, and when does it change.
 */
import { isAdventSaturday, isHoliday, type GermanState } from "./holidays";
import { addDaysISO, hhmmToMinutes, localParts, parseBerlin, prevDay, type LocalParts } from "./time";
import type {
  DriverProfile, Regulation, Requirement, SignReading, Status, TimeWindow, Verdict, RegulationKind,
} from "./types";

const STEP_MS = 5 * 60_000;
const HORIZON_MS = 7 * 24 * 60 * 60_000;

export interface EvalOptions {
  state?: GermanState;
  /** Only the status right now: skip the week-long search for the next change (the map colours need nothing more). leaveBy and nextChange stay null. */
  statusOnly?: boolean;
}

function dayMatches(win: TimeWindow, day: LocalParts["day"], date: string, state: GermanState): boolean {
  if (win.adventOnly && !isAdventSaturday(date)) return false;
  const hol = !!isHoliday(date, state);
  if (hol && win.includeHolidays) return true;
  if (hol && win.excludeHolidays) return false;
  return win.days.includes(day);
}

export function inWindow(win: TimeWindow, p: LocalParts, state: GermanState = "BE"): boolean {
  const from = hhmmToMinutes(win.from);
  const to = hhmmToMinutes(win.to);
  if (from === to || (from === 0 && to === 1440)) return dayMatches(win, p.day, p.date, state);
  if (from < to) return dayMatches(win, p.day, p.date, state) && p.minutes >= from && p.minutes < to;
  // Overnight window, e.g. 18:00–06:00 starting on the listed day
  return (
    (dayMatches(win, p.day, p.date, state) && p.minutes >= from) ||
    (dayMatches(win, prevDay(p.day), addDaysISO(p.date, -1), state) && p.minutes < to)
  );
}

function isActive(reg: Regulation, t: Date, p: LocalParts, state: GermanState): boolean {
  if (reg.validFrom) {
    const f = parseBerlin(reg.validFrom);
    if (f && t < f) return false;
  }
  if (reg.validTo) {
    const to = parseBerlin(reg.validTo, true);
    if (to && t >= to) return false;
  }
  if (!reg.when || reg.when.length === 0) return true;
  return reg.when.some((w) => inWindow(w, p, state));
}

const norm = (z?: string) => (z ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

function zoneMatch(reg: Regulation, profile: DriverProfile): "yes" | "no" | "unknown" {
  if (!profile.residentZone) return "no";
  if (!reg.permitZone) return "unknown";
  const a = norm(reg.permitZone), b = norm(profile.residentZone);
  if (!a || !b) return "unknown";
  return a === b || a.endsWith(b) || b.endsWith(a) ? "yes" : "no";
}

function exempt(reg: Regulation, profile: DriverProfile): boolean {
  const ex = reg.exemptions ?? [];
  if (ex.includes("residents") && zoneMatch(reg, profile) !== "no") return true;
  if (ex.includes("ev") && profile.ev) return true;
  if (ex.includes("disabled") && profile.disabledBadge) return true;
  return false;
}

interface Snapshot {
  status: Status;
  requirements: Requirement[];
  limitMinutes?: number;
  disc: boolean;
  personalised: boolean;
  zoneUnknown: boolean;
  driver?: RegulationKind;
}

const ONLY_KINDS: RegulationKind[] = ["loading_only", "taxi_only", "car_sharing_only"];

export function snapshot(regs: Regulation[], t: Date, profile: DriverProfile, state: GermanState = "BE"): Snapshot {
  const p = localParts(t);
  const vehicle = profile.vehicle ?? "car";
  const active = regs.filter(
    (r) => isActive(r, t, p, state) && (!r.vehicleTypes?.length || r.vehicleTypes.includes(vehicle)),
  );
  let personalised = false;
  let zoneUnknown = false;

  const blocking = (kind: RegulationKind) => active.find((r) => r.kind === kind);
  const hit = (kind: RegulationKind) => {
    const r = blocking(kind);
    if (!r) return undefined;
    if (exempt(r, profile)) {
      personalised = true;
      if (r.exemptions?.includes("residents") && zoneMatch(r, profile) === "unknown") zoneUnknown = true;
      return undefined;
    }
    return r;
  };

  if (hit("no_stopping"))
    return { status: "not_allowed", requirements: [], disc: false, personalised, zoneUnknown, driver: "no_stopping" };
  if (hit("no_parking"))
    return {
      status: "not_allowed", requirements: [{ type: "short_stop_only" }], disc: false, personalised, zoneUnknown, driver: "no_parking",
    };
  for (const k of ONLY_KINDS) {
    if (hit(k)) return { status: "not_allowed", requirements: [], disc: false, personalised, zoneUnknown, driver: k };
  }
  const ev = blocking("ev_charging_only");
  if (ev) {
    if (!profile.ev) return { status: "not_allowed", requirements: [], disc: false, personalised, zoneUnknown, driver: "ev_charging_only" };
    personalised = true;
  }
  const dis = blocking("disabled_only");
  if (dis) {
    if (!profile.disabledBadge) return { status: "not_allowed", requirements: [], disc: false, personalised, zoneUnknown, driver: "disabled_only" };
    personalised = true;
  }

  const res = blocking("residents_only");
  if (res) {
    const m = zoneMatch(res, profile);
    if (m === "no") {
      return {
        status: "residents_only",
        requirements: [{ type: "resident_permit", zone: res.permitZone }],
        disc: false, personalised, zoneUnknown: zoneUnknown || !res.permitZone, driver: "residents_only",
      };
    }
    personalised = true;
    if (m === "unknown") zoneUnknown = true;
  }

  const requirements: Requirement[] = [];
  let limit: number | undefined;
  let disc = false;
  let driver: RegulationKind | undefined;
  const take = (m?: number) => {
    if (m && m > 0) limit = limit ? Math.min(limit, m) : m;
  };

  const paid = hit("paid");
  if (paid) {
    requirements.push({ type: "ticket" });
    take(paid.maxStayMinutes);
    driver = "paid";
  }
  const d = hit("parking_disc");
  if (d) {
    requirements.push({ type: "parking_disc", minutes: d.maxStayMinutes });
    take(d.maxStayMinutes);
    disc = true;
    driver ??= "parking_disc";
  }
  const ms = hit("max_stay");
  if (ms?.maxStayMinutes) {
    requirements.push({ type: "max_stay", minutes: ms.maxStayMinutes });
    take(ms.maxStayMinutes);
    driver ??= "max_stay";
  }
  if (limit && paid && !d && !ms) requirements.push({ type: "max_stay", minutes: limit });

  return {
    status: requirements.length ? "allowed_conditions" : "allowed",
    requirements,
    limitMinutes: limit,
    disc,
    personalised,
    zoneUnknown,
    driver: driver ?? (res ? "residents_only" : ev ? "ev_charging_only" : dis ? "disabled_only" : undefined),
  };
}

const sig = (s: Snapshot) => `${s.status}|${s.requirements.map((r) => r.type).sort().join(",")}`;
const parkable = (s: Status) => s === "allowed" || s === "allowed_conditions";

/** Round up to the next half hour (§ 13 Abs. 2 StVO: disc is set to the next half hour after arrival). */
export function discRound(t: Date): Date {
  const half = 30 * 60_000;
  return new Date(Math.ceil(t.getTime() / half) * half);
}

export function evaluate(
  reading: Pick<SignReading, "kind" | "regulations" | "confidence">,
  now: Date,
  profile: DriverProfile = {},
  opts: EvalOptions = {},
): Verdict {
  const state = opts.state ?? "BE";
  if (reading.kind !== "parking_sign" || reading.regulations.length === 0) {
    return { status: "unclear", canParkNow: null, leaveBy: null, nextChange: null, requirements: [], personalised: false };
  }
  const regs = reading.regulations;
  const start = snapshot(regs, now, profile, state);
  const startSig = sig(start);
  const canPark = parkable(start.status);
  if (opts.statusOnly) {
    return {
      status: start.status, canParkNow: canPark, leaveBy: null, nextChange: null, requirements: start.requirements,
      discTime: start.disc ? discRound(now).toISOString() : undefined, personalised: start.personalised,
      zoneUnknown: start.zoneUnknown || undefined, driver: start.driver,
    };
  }

  let leaveBy: Date | null = null;
  let nextChange: Verdict["nextChange"] = null;
  let clockStart: Date | null = null;
  let deadline: Date | null = null;

  if (canPark && start.limitMinutes) {
    clockStart = start.disc ? discRound(now) : now;
    deadline = new Date(clockStart.getTime() + start.limitMinutes * 60_000);
  }

  const first = Math.ceil((now.getTime() + 1) / STEP_MS) * STEP_MS;
  for (let ms = first; ms <= now.getTime() + HORIZON_MS; ms += STEP_MS) {
    const t = new Date(ms);
    const s = snapshot(regs, t, profile, state);
    if (!nextChange && sig(s) !== startSig) nextChange = { at: t.toISOString(), status: s.status };
    if (!canPark) {
      if (nextChange) break;
      continue;
    }
    if (deadline && t >= deadline) {
      leaveBy = deadline;
      break;
    }
    if (!parkable(s.status)) {
      leaveBy = t;
      break;
    }
    if (s.limitMinutes) {
      if (!clockStart) {
        clockStart = t; // restriction began during the stay: disc set to its start
        deadline = new Date(t.getTime() + s.limitMinutes * 60_000);
      }
    } else {
      clockStart = null;
      deadline = null;
    }
    if (nextChange && leaveBy) break;
  }

  return {
    status: start.status,
    canParkNow: canPark,
    leaveBy: leaveBy ? leaveBy.toISOString() : null,
    nextChange,
    requirements: start.requirements,
    discTime: start.disc ? discRound(now).toISOString() : undefined,
    personalised: start.personalised,
    zoneUnknown: start.zoneUnknown || undefined,
    driver: start.driver,
  };
}
