import type { Locale } from "@/lib/i18n/config";

/**
 * "Rental or car-sharing car?" disclosure. Only statements backed by official sources (fetched 2026-12-01):
 *  - https://www.gesetze-im-internet.de/stvo_2013/anlage_2.html  Zeichen 283: "Das Halten auf der Fahrbahn ist verboten."; Zeichen 286: "Wer ein
 *    Fahrzeug führt, darf nicht länger als drei Minuten auf der Fahrbahn halten, ausgenommen zum Ein- oder Aussteigen oder zum Be- oder Entladen."
 *    Zusatzzeichen (lfd. Nr. 63.6) zu Zeichen 286: "Durch das Zusatzzeichen zu Zeichen 286 wird das Parken für Carsharingfahrzeuge (§ 39 Absatz 11)
 *    innerhalb der gekennzeichneten Flächen erlaubt." So a sign MAY allow car-sharing vehicles; whether it does is decided by the sign on site.
 *  - https://service.berlin.de/dienstleistung/350186/  Carsharingplakette: "Durch die Kennzeichnung können Carsharing-Fahrzeuge beim Parken
 *    und bei den Parkgebühren leichter bevorrechtigt werden."
 *  - https://www.gesetze-im-internet.de/csgg/__3.html  CsgG § 3 Abs. 2 Nr. 1: privileges "für das Parken auf öffentlichen Straßen oder Wegen",
 *    only if safety and flow of traffic are not impaired (Abs. 1).
 * Deliberately left out (no official source found): whether a car-sharing permit exempts from residents-only parking, the usual reason for
 * fines, fee-discount amounts (only press reports), anything about particular operators.
 */
export interface RentalContent {
  title: string;
  /** shown on sides with a ban or residents-only rule, not on paid-only sides */
  ban: string;
  points: string[];
  honest: string;
  sources: { label: string; url: string }[];
}

export const RENTAL: Record<Locale, RentalContent> = {
  de: {
    title: "Miet- oder Carsharing-Auto?",
    ban: "Verbote und Anwohnerregeln gelten grundsätzlich für alle Fahrzeuge. Ein Zusatzzeichen kann das Parken für Carsharing-Fahrzeuge erlauben (Anlage 2 StVO, Zusatzzeichen zu Zeichen 286). Ob das hier der Fall ist, zeigt nur das Schild vor Ort.",
    points: [
      "Beim Parken und bei den Parkgebühren können Carsharing-Fahrzeuge in Berlin bevorrechtigt werden (Carsharing-Plakette). Was für dein Auto gilt, kann diese App nicht wissen.",
    ],
    honest: "Regeln für Anbieter ändern sich. Das Schild vor Ort gilt immer.",
    sources: [
      { label: "StVO Anlage 2 (Zeichen 283, 286, Zusatzzeichen)", url: "https://www.gesetze-im-internet.de/stvo_2013/anlage_2.html" },
      { label: "Carsharing-Plakette (service.berlin.de)", url: "https://service.berlin.de/dienstleistung/350186/" },
      { label: "Carsharinggesetz § 3", url: "https://www.gesetze-im-internet.de/csgg/__3.html" },
    ],
  },
  en: {
    title: "Rental or car-sharing car?",
    ban: "Bans and residents-only rules apply to vehicles in general. A sign may allow parking for car-sharing vehicles (StVO Annex 2, additional sign to sign 286). Only the sign on site shows whether that is the case here.",
    points: [
      "In Berlin, car-sharing vehicles can get privileges for parking and parking fees (car-sharing sticker). What applies to your car, this app cannot know.",
    ],
    honest: "Rules for operators change. The sign on site always wins.",
    sources: [
      { label: "StVO Annex 2 (signs 283, 286, additional sign)", url: "https://www.gesetze-im-internet.de/stvo_2013/anlage_2.html" },
      { label: "Car-sharing sticker (service.berlin.de)", url: "https://service.berlin.de/dienstleistung/350186/" },
      { label: "Car-sharing act § 3", url: "https://www.gesetze-im-internet.de/csgg/__3.html" },
    ],
  },
};
