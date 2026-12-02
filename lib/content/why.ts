import type { Locale } from "@/lib/i18n/config";

/**
 * Plain-language texts for "Why is this red?" and the source/conflict lines. Pure data; the logic is in lib/osm/why.ts.
 *
 * Verified against official sources (fetched 2026-12-01):
 *  - https://www.gesetze-im-internet.de/stvo_2013/anlage_2.html
 *    Zeichen 283 "Absolutes Haltverbot": "Das Halten auf der Fahrbahn ist verboten."
 *    Zeichen 286 "Eingeschränktes Haltverbot": "Wer ein Fahrzeug führt, darf nicht länger als drei Minuten auf der Fahrbahn halten,
 *    ausgenommen zum Ein- oder Aussteigen oder zum Be- oder Entladen."
 *  - https://www.gesetze-im-internet.de/stvo_2013/__12.html  § 12 Abs. 2: "Wer sein Fahrzeug verlässt oder länger als drei Minuten hält, der parkt."
 * The map data (OpenStreetMap no_parking / no_standing / no_stopping) does not say which sign stands there, so the texts below say only what is true
 * for the tag ("parking is not allowed", "stopping is not allowed") and never name Zeichen 283 or 286 or claim a 3-minute rule. Zeichen 283 covers
 * the Fahrbahn only, and OSM no_standing means "may stop while staying in the vehicle", which is not the 3 minutes of Zeichen 286.
 * Worded as "the map data says", never as a legal claim: what a mapped tag means on a given street.
 */
export interface WhyText {
  why: string;
  appliesAllDay: string;
  /** {when} = the hours, e.g. "Mo-Fr 07:00-19:00" */
  applies: string;
  appliesNow: string;
  appliesLater: string;
  /** a selected time other than now, when the rule is active then */
  appliesAt: string;
  weakNoAccess: string;
  weakConflict: string;
  rule: Record<"no_stopping" | "no_parking" | "loading_only" | "residents_only" | "disabled_only" | "ev_charging_only" | "taxi_only" | "car_sharing_only", string>;
  /** residents zone sentence, {zone} */
  residentsZone: string;
  weakPrivate: string;
  weakLoading: string;
  unknown: string;
  /** short phrases used in "OpenStreetMap says: …" */
  short: Record<"no_stopping" | "no_parking" | "loading_only" | "residents_only" | "disabled_only" | "ev_charging_only" | "taxi_only" | "car_sharing_only" | "private" | "noAccess" | "free" | "paid" | "paidNoHours", string>;
  osmSays: string;
  officialSays: string;
  /** {zone} appended to the official line when known */
  zone: string;
  stricter: string;
  official: string;
  check: string;
  noHours: string;
  source: string;
  sourceOsm: string;
  sourceBoth: string;
  allDay: string;
  /** label for windows that only apply on Saturdays in Advent */
  advent: string;
  days: string[];
}

export const WHY: Record<Locale, WhyText> = {
  de: {
    why: "Warum",
    appliesAllDay: "ganztägig",
    applies: "Gilt: {when}.",
    appliesNow: "Jetzt in Kraft.",
    appliesLater: "Zu dieser Zeit nicht in Kraft.",
    appliesAt: "Zu dieser Zeit in Kraft.",
    rule: {
      no_stopping: "Halten ist hier nicht erlaubt (laut Kartendaten).",
      no_parking: "Parken ist hier nicht erlaubt (laut Kartendaten). Kurzes Halten kann erlaubt sein, das Schild vor Ort entscheidet.",
      loading_only: "Ladezone: Hier darf nur be- oder entladen werden, Parken ist nicht erlaubt.",
      residents_only: "Nur für Anwohner mit Parkausweis{zone}.",
      disabled_only: "Nur für Schwerbehinderte mit Parkausweis.",
      ev_charging_only: "Nur für E-Fahrzeuge beim Laden.",
      taxi_only: "Nur für Taxis.",
      car_sharing_only: "Nur für Carsharing-Fahrzeuge.",
    },
    residentsZone: " (Zone {zone})",
    weakPrivate: "In den Kartendaten als privat oder nur für Kunden markiert: nicht zum allgemeinen Parken gedacht. Das ist kein bestätigtes Parkverbot.",
    weakLoading: "In den Kartendaten als Ladezone markiert, aber ohne Uhrzeiten. Das gilt vielleicht nur zu bestimmten Zeiten.",
    weakNoAccess: "In den Kartendaten als nicht öffentlich zugänglich markiert. Das ist kein bestätigtes Parkverbot.",
    weakConflict: "Die beiden Datenquellen sind sich bei den Zeiten nicht einig, deshalb können wir nicht sagen, ob hier jetzt frei ist.",
    unknown: "Wir konnten die Regel aus den Kartendaten nicht sicher lesen.",
    short: {
      no_stopping: "Halten nicht erlaubt",
      no_parking: "Parken nicht erlaubt",
      loading_only: "nur Laden",
      residents_only: "nur Anwohner",
      disabled_only: "nur mit Behindertenausweis",
      ev_charging_only: "nur E-Laden",
      taxi_only: "nur Taxi",
      car_sharing_only: "nur Carsharing",
      private: "privat oder nur für Kunden",
      noAccess: "nicht öffentlich zugänglich",
      free: "kostenlos",
      paid: "kostenpflichtig {when}",
      paidNoHours: "kostenpflichtig, ohne Uhrzeiten",
    },
    osmSays: "OpenStreetMap sagt: {what}.",
    officialSays: "Die offiziellen Berliner Zonendaten sagen: kostenpflichtig {when}{zone}.",
    zone: " (Zone {zone})",
    stricter: "Wir zeigen die strengere Angabe.",
    official: "Wir zeigen die offiziellen Zeiten.",
    check: "Prüfe das Schild vor Ort.",
    noHours: "ohne Uhrzeiten",
    source: "Quelle",
    sourceOsm: "OpenStreetMap",
    sourceBoth: "OpenStreetMap und offizielle Berliner Zonendaten",
    allDay: "ganztägig",
    advent: "Advents-Sa",
    days: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
  },
  en: {
    why: "Why",
    appliesAllDay: "all day",
    applies: "Applies: {when}.",
    appliesNow: "In effect now.",
    appliesLater: "Not in effect at this time.",
    appliesAt: "In effect at this time.",
    rule: {
      no_stopping: "Stopping is not allowed here (according to the map data).",
      no_parking: "Parking is not allowed here (according to the map data). Stopping briefly may be allowed; the sign on site decides.",
      loading_only: "Loading zone: only loading and unloading is allowed here, not parking.",
      residents_only: "Only for residents with a permit{zone}.",
      disabled_only: "Only for disabled drivers with a permit.",
      ev_charging_only: "Only for electric cars while charging.",
      taxi_only: "Taxis only.",
      car_sharing_only: "Car-sharing vehicles only.",
    },
    residentsZone: " (zone {zone})",
    weakPrivate: "The map data marks this as private or customers only: not meant for general parking. That is not a confirmed parking ban.",
    weakLoading: "The map data marks a loading zone but gives no hours. It may only apply at certain times.",
    weakNoAccess: "The map data marks this as not open to the public. That is not a confirmed parking ban.",
    weakConflict: "The two data sources disagree on the hours, so we cannot say whether parking is free here right now.",
    unknown: "We could not read the rule from the map data with confidence.",
    short: {
      no_stopping: "stopping not allowed",
      no_parking: "parking not allowed",
      loading_only: "loading only",
      residents_only: "residents only",
      disabled_only: "disabled permit only",
      ev_charging_only: "EV charging only",
      taxi_only: "taxis only",
      car_sharing_only: "car-sharing only",
      private: "private or customers only",
      noAccess: "not open to the public",
      free: "free of charge",
      paid: "paid parking {when}",
      paidNoHours: "paid parking, no hours given",
    },
    osmSays: "OpenStreetMap says: {what}.",
    officialSays: "The official Berlin zone data says: paid parking {when}{zone}.",
    zone: " (zone {zone})",
    stricter: "We show the stricter one.",
    official: "We show the official hours.",
    check: "Check the sign on site.",
    noHours: "no hours given",
    source: "Source",
    sourceOsm: "OpenStreetMap",
    sourceBoth: "OpenStreetMap and official Berlin zone data",
    allDay: "all day",
    advent: "Advent Saturdays",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  },
};
