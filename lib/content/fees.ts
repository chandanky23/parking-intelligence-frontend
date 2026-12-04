import type { Locale } from "@/lib/i18n/config";

/**
 * Ticket machine vs. parking apps. Germany-wide terms read on the providers' own pages on 2026-12-04; none publishes a Berlin figure.
 *  - EasyPark https://www.easypark.com/de/preise: "bis zu 15 % der Parkkosten", minimum per session between 0,00 € and 0,55 €.
 *  - Parkster https://www.parkster.com/de/de/angebot/: "Neutral" without service fee, "Express" 0,50 € per session.
 *  - PARCO https://www.parco-app.de/gebuehren: "in den meisten Städten" 0,15 € + 5 % of the parking fee, plus VAT (19 %).
 *  - PayByPhone: no figure published on the pages read, so it is not calculated.
 */
export const FEES_AS_OF = "2026-12-04";
export const DURATIONS = [30, 60, 120, 240];

export interface CostRow { id: "machine" | "parkster" | "parksterExpress" | "parco" | "easypark"; lo: number; hi: number; url?: string }

const cent = (n: number) => Math.round(n * 100) / 100;

/** Euros for `minutes` at `eurPerHour`. lo = hi unless the provider only publishes an upper limit. */
export function costRows(eurPerHour: number, minutes: number): CostRow[] {
  const base = cent((eurPerHour * minutes) / 60);
  const row = (id: CostRow["id"], lo: number, hi: number, url?: string): CostRow => ({ id, lo: cent(lo), hi: cent(hi), url });
  const parco = base + (0.15 + 0.05 * base) * 1.19;
  return [
    row("machine", base, base),
    row("parkster", base, base, "https://www.parkster.com/de/de/angebot/"),
    row("parksterExpress", base + 0.5, base + 0.5, "https://www.parkster.com/de/de/angebot/"),
    row("parco", parco, parco, "https://www.parco-app.de/gebuehren"),
    row("easypark", base, base + Math.max(0.15 * base, 0.55), "https://www.easypark.com/de/preise"),
  ];
}

export const COST: Record<Locale, { title: string; at: string; names: Record<CostRow["id"], string>; upTo: string; note: string }> = {
  de: {
    title: "Automat oder App: was kostet es?",
    at: "bei {e} € pro Stunde",
    names: { machine: "Automat", parkster: "Parkster Neutral", parksterExpress: "Parkster Express", parco: "PARCO", easypark: "EasyPark (pro Vorgang)" },
    upTo: "{lo} bis {hi}",
    note: "Deutschlandweite Angaben der Anbieter, Stand 04.12.2026, nicht speziell für Berlin. PayByPhone nennt keinen Betrag. Der Preis in der App zählt. Abos sind nicht berücksichtigt.",
  },
  en: {
    title: "Machine or app: what does it cost?",
    at: "at €{e} per hour",
    names: { machine: "Ticket machine", parkster: "Parkster Neutral", parksterExpress: "Parkster Express", parco: "PARCO", easypark: "EasyPark (pay per use)" },
    upTo: "{lo} to {hi}",
    note: "Germany-wide figures published by the providers, as of 4 Dec 2026, not specific to Berlin. PayByPhone publishes no amount. The price shown in the app counts. Subscriptions are not included.",
  },
};
