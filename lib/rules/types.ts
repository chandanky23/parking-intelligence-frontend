/**
 * Shared types between the AI reader (server) and the rules engine (server + client).
 * The model only *reads* signs into `SignReading`; code decides the verdict.
 */

export const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"] as const;
export type Day = (typeof DAYS)[number];

export interface TimeWindow {
  /** Weekdays the window starts on. */
  days: Day[];
  /** "HH:MM" 24h. If from > to the window runs past midnight. "00:00"–"24:00" = all day. */
  from: string;
  to: string;
  /** "werktags" style windows do not apply on public holidays. */
  excludeHolidays?: boolean;
  /** "Sonn- und Feiertags": window also applies on public holidays (whatever the weekday). */
  includeHolidays?: boolean;
  /** only on Saturdays in Advent ("Advents-Sa", e.g. the Spandau zones 10-13) */
  adventOnly?: boolean;
}

export type RegulationKind =
  | "no_stopping" // Z. 283 absolutes Haltverbot (also temporary/mobile)
  | "no_parking" // Z. 286 eingeschränktes Haltverbot (3 min loading/boarding ok)
  | "residents_only" // Bewohner mit Parkausweis Nr. X
  | "paid" // Parkschein / Handyparken
  | "parking_disc" // Parkscheibe, usually with maxStayMinutes
  | "max_stay" // time limit without disc (rare)
  | "loading_only" // Ladezone / Lieferverkehr
  | "ev_charging_only" // Z. 314 + E-Fahrzeuge während Ladevorgang
  | "disabled_only" // Schwerbehindert mit Parkausweis Nr.
  | "taxi_only" // Taxenstand Z. 229
  | "car_sharing_only" // Carsharing Z. 314 + 1060-…
  | "parking_allowed"; // Z. 314 / 315 plain parking

export type Exemption = "residents" | "ev" | "disabled" | "delivery" | "taxi" | "car_sharing";
export type VehicleType = "car" | "truck" | "bus" | "motorcycle" | "trailer" | "camper";

export interface Regulation {
  kind: RegulationKind;
  /** Empty or missing = always. */
  when?: TimeWindow[];
  maxStayMinutes?: number;
  /** Who is exempt from this restriction (e.g. "Bewohner mit Parkausweis Nr. 23 frei"). */
  exemptions?: Exemption[];
  permitZone?: string;
  /** Temporary signs: ISO date (YYYY-MM-DD) or datetime, Europe/Berlin. */
  validFrom?: string;
  validTo?: string;
  /** If set, the regulation only applies to these vehicle types. */
  vehicleTypes?: VehicleType[];
  /** Parking only on the pavement / half on pavement (Z. 315) etc. Informational. */
  placement?: "street" | "pavement" | "half_pavement" | "lot";
  /** Which side/direction the sign covers. */
  arrow?: "left" | "right" | "both" | "none";
}

export interface DetectedSign {
  /** StVO number, e.g. "283", "286", "314", "315", "1040-30", "1020-32". */
  code?: string;
  name: string;
}

export type ReadingKind = "parking_sign" | "other_traffic_sign" | "not_a_sign";

export interface SignReading {
  kind: ReadingKind;
  signs: DetectedSign[];
  regulations: Regulation[];
  detectedText: string;
  /** Plain-language explanation in the user's language. Never claims "now". */
  explanation: string;
  warnings: string[];
  confidence: "low" | "medium" | "high";
}

export interface DriverProfile {
  residentZone?: string;
  ev?: boolean;
  disabledBadge?: boolean;
  vehicle?: VehicleType;
}

export type Status =
  | "allowed" // free, no conditions
  | "allowed_conditions" // ticket / disc / max stay
  | "residents_only"
  | "not_allowed"
  | "unclear";

export type Requirement =
  | { type: "ticket" }
  | { type: "parking_disc"; minutes?: number }
  | { type: "max_stay"; minutes: number }
  | { type: "resident_permit"; zone?: string }
  | { type: "short_stop_only" }; // Z. 286: max 3 min loading/boarding

export interface Verdict {
  status: Status;
  canParkNow: boolean | null;
  /** When you must have left (ISO), or null if no limit in the next 7 days. */
  leaveBy: string | null;
  /** Next time the situation changes for you (ISO) and what it becomes. */
  nextChange: { at: string; status: Status } | null;
  requirements: Requirement[];
  /** Disc time to set (ISO, rounded up to next half hour) when a disc is required now. */
  discTime?: string;
  /** True when the profile changed the outcome (e.g. resident permit matched). */
  personalised: boolean;
  /** Resident restriction exists but we don't know if the user's zone matches. */
  zoneUnknown?: boolean;
  /** Primary regulation driving the status. */
  driver?: RegulationKind;
}
