/**
 * Reminder planning: turns a verdict into the reminder choices we offer, and the texts we send.
 * Pure functions (no browser/server APIs) so they are unit-tested.
 */
import type { Dict } from "@/lib/i18n/de";
import { fmt, formatDuration, smartTime, type Locale } from "@/lib/i18n/config";
import type { Status, Verdict } from "@/lib/rules/types";

export type ReminderKind = "parking_expiry" | "rule_change" | "temp_no_parking";

export interface ReminderOption {
  id: string;
  kind: ReminderKind;
  /** When the push fires (ISO). */
  fireAt: string;
  /** Minutes before the deadline (lead mode) or minutes from now (timer mode). */
  leadMin: number;
  /** The moment you must be gone (ISO), null for timers. */
  deadline: string | null;
  mode: "lead" | "timer";
}

const LEADS = [5, 15, 30, 60];
const TIMERS = [60, 120, 180];
const MIN_LEAD_MS = 60_000; // don't offer a reminder that would fire within a minute

const parkable = (s: Status) => s === "allowed" || s === "allowed_conditions";

export function reminderOptions(v: Verdict, now: Date, temporary = false): ReminderOption[] {
  if (!v.canParkNow) return [];

  if (v.leaveBy) {
    const deadline = new Date(v.leaveBy);
    const ruleChange = !!v.nextChange && v.nextChange.at === v.leaveBy && !parkable(v.nextChange.status);
    const kind: ReminderKind = ruleChange ? (temporary ? "temp_no_parking" : "rule_change") : "parking_expiry";
    return LEADS.map((lead) => ({
      id: `lead-${lead}`,
      kind,
      fireAt: new Date(deadline.getTime() - lead * 60_000).toISOString(),
      leadMin: lead,
      deadline: v.leaveBy,
      mode: "lead" as const,
    })).filter((o) => new Date(o.fireAt).getTime() > now.getTime() + MIN_LEAD_MS);
  }

  return TIMERS.map((m) => ({
    id: `timer-${m}`,
    kind: "parking_expiry" as const,
    fireAt: new Date(now.getTime() + m * 60_000).toISOString(),
    leadMin: m,
    deadline: null,
    mode: "timer" as const,
  }));
}

/** Default selection: 15 minutes before if possible, else the longest lead that still fits. */
export function recommended(options: ReminderOption[]): ReminderOption | undefined {
  return options.find((o) => o.mode === "lead" && o.leadMin === 15) ?? options[options.length - 1] ?? options[0];
}

export interface Message {
  title: string;
  body: string;
}

export function buildMessage(
  opt: ReminderOption,
  v: Verdict,
  t: Dict["remind"],
  verdictLabels: Dict["verdict"],
  lang: Locale,
  now: Date,
): Message {
  const m = t.msg;
  if (opt.mode === "timer") return { title: m.timerTitle, body: fmt(m.timerBody, { d: formatDuration(lang, opt.leadMin) }) };
  const time = smartTime(lang, opt.deadline!, now);
  if (opt.kind === "temp_no_parking") return { title: m.tempTitle, body: fmt(m.tempBody, { time }) };
  if (opt.kind === "rule_change") {
    const status = v.nextChange ? verdictLabels[v.nextChange.status] : "";
    return { title: m.ruleTitle, body: fmt(m.ruleBody, { time, status }) };
  }
  return { title: m.expiryTitle, body: fmt(m.expiryBody, { n: opt.leadMin, time }) };
}

export interface CalendarEvent {
  title: string;
  /** ISO start of the calendar event. */
  start: string;
  /** Alarm offsets in minutes before the start (0 = at start). */
  alarms: number[];
  description: string;
}

/** The universal fallback: a calendar event whose alert is raised by the phone's own Calendar app. */
export function calendarEvent(
  opt: ReminderOption,
  t: Dict["remind"],
  lang: Locale,
  now: Date,
): CalendarEvent {
  if (opt.mode === "timer") {
    return { title: t.calTitleTimer, start: opt.fireAt, alarms: [0], description: t.calDesc };
  }
  const time = smartTime(lang, opt.deadline!, now);
  return {
    title: fmt(t.calTitle, { time }),
    start: opt.deadline!,
    alarms: Array.from(new Set([opt.leadMin, 5])).sort((a, b) => b - a),
    description: t.calDesc,
  };
}
