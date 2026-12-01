import type { Locale } from "@/lib/i18n/config";

/**
 * "How do I pay?" content for paid parking in Berlin. Pure data.
 *
 * Sources (official berlin.de pages, fetched 2026-12-01):
 *  - https://www.berlin.de/ba-fk/parken  (Bezirksamt Friedrichshain-Kreuzberg)
 *    "Während der bewirtschafteten Zeiten benötigen Sie zum Parken einen Parkschein."
 *    "Sie können den Parkschein auch über eine App bezahlen."
 *    "Bitte legen Sie den Parkschein gut sichtbar hinter die Windschutzscheibe."
 *    "Wenn Sie den Parkschein über eine Smartphone-App gekauft haben, müssen Sie keinen Parkschein auslegen."
 *  - https://www.berlin.de/ba-friedrichshain-kreuzberg/politik-und-verwaltung/aemter/ordnungsamt/aussendienst/artikel.165293.php
 *    (ticket machines and mobile parking mentioned)
 * Deliberately left out (not verifiable or inconsistent across pages): payment methods at
 * machines (coins/card), provider names, prices, fines. Prices come from the map data.
 */
export interface PayContent {
  title: string;
  steps: string[];
  source: string;
  sourceUrl: string;
}

export const PAY: Record<Locale, PayContent> = {
  de: {
    title: "So bezahlst du",
    steps: [
      "Zahle am Parkscheinautomaten oder in einer Parkapp.",
      "Zahlen musst du zu den bewirtschafteten Zeiten, die hier angezeigt werden.",
      "Automaten-Parkschein: gut sichtbar hinter die Windschutzscheibe legen.",
      "Per App bezahlt: Du musst keinen Parkschein auslegen.",
    ],
    source: "Quelle: berlin.de",
    sourceUrl: "https://www.berlin.de/ba-fk/parken",
  },
  en: {
    title: "How do I pay?",
    steps: [
      "Pay at a ticket machine or in a parking app.",
      "You pay during the enforced hours shown here.",
      "Machine ticket: put it clearly visible behind the windscreen.",
      "Paid by app: you do not need to display a ticket.",
    ],
    source: "Source: berlin.de",
    sourceUrl: "https://www.berlin.de/ba-fk/parken",
  },
};
