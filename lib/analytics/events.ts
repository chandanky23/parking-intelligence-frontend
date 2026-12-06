import { z } from "zod";

/**
 * The ONLY events the server accepts. No free text, no raw coordinates, no PII.
 * Add new events here with a strict props schema.
 */
const status = z.enum(["allowed", "allowed_conditions", "residents_only", "not_allowed", "unclear"]);

export const EVENT_SCHEMAS = {
  app_opened: z.object({ standalone: z.boolean().optional() }),
  scan_started: z.object({ source: z.enum(["camera", "upload", "demo"]) }),
  scan_completed: z.object({
    status,
    kind: z.enum(["parking_sign", "other_traffic_sign", "not_a_sign"]),
    signCodes: z.array(z.string().max(12)).max(10),
    confidence: z.enum(["low", "medium", "high"]),
    personalised: z.boolean(),
    latencyMs: z.number().int().nonnegative().max(120_000),
  }),
  scan_failed: z.object({ code: z.string().max(40) }),
  scan_feedback: z.object({ value: z.enum(["correct", "wrong"]), status }),
  park_here: z.object({ status, hasLimit: z.boolean(), source: z.enum(["scan", "map"]).optional() }),
  // parking map: counts and outcomes only. Never the search text, never coordinates (a ~150 m geohash only with location consent).
  map_opened: z.object({}),
  map_location: z.object({ result: z.enum(["ok", "denied"]) }),
  map_street_checked: z.object({
    source: z.enum(["tap", "search", "locate"]),
    found: z.boolean(),
    status,
    option: z.number().int().min(0).max(4),
  }),
  map_time_changed: z.object({ option: z.number().int().min(0).max(4) }),
  report_shared: z.object({ tags: z.number().int().min(1).max(4) }),
  map_mine_filter: z.object({ fav: z.boolean(), recent: z.boolean(), only: z.boolean() }),
  map_search: z.object({ outcome: z.enum(["picked", "none", "error"]), count: z.number().int().min(0).max(10) }),
  map_legend_opened: z.object({}),
  map_details_closed: z.object({ via: z.enum(["button", "swipe", "escape"]) }),
  map_details_reopened: z.object({}),
  map_special_bay_tapped: z.object({ kind: z.enum(["disabled", "ev"]) }),
  drive_previewed: z.object({ ok: z.boolean() }),
  drive_started: z.object({}),
  drive_arrived: z.object({}),
  drive_ended: z.object({ how: z.enum(["button", "arrived", "answered", "left"]) }),
  outcome_sent: z.object({ found: z.enum(["yes", "no"]), via: z.enum(["prompt", "left"]) }),
  map_alternative_tapped: z.object({ kind: z.enum(["free", "cheaper", "unmapped"]) }),
  pay_explainer_opened: z.object({ source: z.enum(["map", "result", "park"]) }),
  map_why_opened: z.object({ kind: z.enum(["ban", "residents", "paid", "result"]) }),
  machine_help_opened: z.object({}),
  disc_help_opened: z.object({ source: z.enum(["map", "result"]) }),
  proof_added: z.object({ kind: z.enum(["sign", "ticket", "machine", "car"]) }),
  proof_shared: z.object({ how: z.enum(["share", "download"]) }),
  walk_back_started: z.object({}),
  cost_check_opened: z.object({}),
  place_saved: z.object({}),
  places_opened: z.object({ tab: z.enum(["fav", "history"]) }),
  place_alert_shown: z.object({ kind: z.enum(["now", "soon"]) }),
  map_error: z.object({ kind: z.enum(["style", "data"]) }),
  spot_shared: z.object({ channel: z.enum(["google_maps", "whatsapp", "native", "copy"]) }),
  profile_updated: z.object({ fields: z.array(z.enum(["residentZone", "ev", "disabledBadge", "vehicle"])) }),
  reminder_set: z.object({
    kind: z.enum(["parking_expiry", "rule_change", "temp_no_parking"]),
    channel: z.enum(["push", "calendar"]),
    leadMin: z.number().int().min(0).max(1440),
  }),
  push_permission: z.object({ result: z.enum(["ok", "denied", "error"]) }),
  sign_opened: z.object({ id: z.string().min(1).max(24) }),
  demo_opened: z.object({ sample: z.string().max(20) }),
  consent_set: z.object({ analytics: z.boolean(), location: z.boolean(), ai: z.boolean() }),
} as const;

export type EventName = keyof typeof EVENT_SCHEMAS;
export type EventProps<N extends EventName> = z.input<(typeof EVENT_SCHEMAS)[N]>;

export const eventEnvelope = z.object({
  name: z.string(),
  props: z.record(z.string(), z.unknown()).default({}),
  /** ~1.2 km geohash, only sent with location consent */
  geohash: z.string().regex(/^[0-9b-hjkmnp-z]{1,7}$/).optional(),
  consent: z.object({ analytics: z.boolean(), location: z.boolean(), ai: z.boolean() }),
  appVersion: z.string().max(20).optional(),
});
