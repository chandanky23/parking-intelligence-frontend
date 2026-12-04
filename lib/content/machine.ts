import type { Locale } from "@/lib/i18n/config";

/**
 * "Ticket machine broken?" help. Pure data plus one helper.
 *
 * What we state, and where it comes from (searched 2026-12-04):
 *  - A machine only counts as broken when it really fails; no change or no card does not count; a handwritten note does not replace the disc;
 *    about 150 m to a working machine is a rule of thumb from court decisions, not a number in the StVO; the disc is allowed only when no working machine is within reach
 *    https://www.bussgeldkatalog.org/parkscheinautomat-defekt/ and https://www.berliner-kurier.de/article/parkautomat-defekt-parkscheibe-150-meter-regel-10332206
 *  - Berlin hotline for machines out of service, free, with the location number: 0800 990 990 1
 *    https://www.berlin.de/ba-mitte/politik-und-verwaltung/aemter/ordnungsamt/parkraumueberwachung/artikel.876219.php
 * We cannot know whether a machine works. We only list the other machines on the map and how far they are.
 */
export const HOTLINE = { label: "0800 990 990 1", tel: "tel:08009909901" };
export const WALK_M = 150;

export interface MachineContent {
  title: string;
  lead: string;
  points: string[];
  others: string;
  none: string;
  near: string;
  far: string;
  hotline: string;
  proofTitle: string;
  caveat: string;
  source: string;
  sourceUrl: string;
}

export const MACHINE: Record<Locale, MachineContent> = {
  de: {
    title: "Automat defekt?",
    lead: "Wir können nicht wissen, ob ein Automat funktioniert. Das hilft dir:",
    points: [
      "Ein Automat gilt nur als defekt, wenn er wirklich ausfällt. Kein Kleingeld oder keine passende Karte reicht nicht.",
      "Funktioniert ein anderer Automat in zumutbarer Nähe, nutze ihn. Die 150 m Fußweg sind nur eine Faustregel aus der Rechtsprechung, kein Gesetz.",
      "Nur wenn keiner in Reichweite funktioniert, ist nach Angaben von ADAC-Ratgebern die Parkscheibe der Weg (nächste halbe Stunde). Ein handgeschriebener Zettel „Automat defekt“ ersetzt sie nicht.",
      "Alternativ per Parkapp zahlen, wenn das Schild das erlaubt.",
    ],
    others: "Andere Automaten in der Nähe",
    none: "Keine weiteren Automaten in der Karte gefunden.",
    near: "innerhalb von etwa 150 m",
    far: "weiter als 150 m",
    hotline: "Defekten Automaten kostenlos melden (Standortnummer vom Automaten angeben):",
    proofTitle: "Foto vom Automaten (Display und Standortnummer)",
    caveat: "Faustregeln, kein Rechtsrat. Vor Ort zählt das Schild, im Streitfall entscheidet das Ordnungsamt.",
    source: "Quelle: Bezirksamt Mitte, bussgeldkatalog.org",
    sourceUrl: "https://www.berlin.de/ba-mitte/politik-und-verwaltung/aemter/ordnungsamt/parkraumueberwachung/artikel.876219.php",
  },
  en: {
    title: "Machine broken?",
    lead: "We cannot know whether a machine works. This helps:",
    points: [
      "A machine only counts as broken when it really fails. No coins or the wrong card does not count.",
      "If another machine within reasonable reach works, use it. The 150 m walk is only a rule of thumb from court decisions, not a law.",
      "Only when none within reach works is the parking disc the way to go, according to ADAC-style advice (set to the next half hour). A handwritten “machine broken” note does not replace it.",
      "Or pay with a parking app, if the sign allows it.",
    ],
    others: "Other machines nearby",
    none: "No other machines found on the map.",
    near: "within about 150 m",
    far: "farther than 150 m",
    hotline: "Report a broken machine for free (give the location number printed on it):",
    proofTitle: "Photo of the machine (display and location number)",
    caveat: "Rules of thumb, not legal advice. The sign counts on site, and the Ordnungsamt decides in a dispute.",
    source: "Source: Bezirksamt Mitte, bussgeldkatalog.org",
    sourceUrl: "https://www.berlin.de/ba-mitte/politik-und-verwaltung/aemter/ordnungsamt/parkraumueberwachung/artikel.876219.php",
  },
};

/** The machines after the first one (which the driver means), nearest first, each marked as within walking reach or not. */
export function otherMachines(list: { distM: number }[]): { distM: number; near: boolean }[] {
  return [...list].sort((a, b) => a.distM - b.distM).slice(1, 4).map((m) => ({ distM: Math.round(m.distM), near: m.distM <= WALK_M }));
}
