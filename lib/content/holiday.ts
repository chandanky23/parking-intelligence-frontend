import type { Locale } from "@/lib/i18n/config";
import { isHoliday } from "@/lib/rules/holidays";

const EN: Record<string, string> = {
  Neujahr: "New Year's Day", "Internationaler Frauentag": "International Women's Day", Karfreitag: "Good Friday",
  Ostermontag: "Easter Monday", "Tag der Arbeit": "Labour Day", "Tag der Befreiung": "Liberation Day",
  "Christi Himmelfahrt": "Ascension Day", Pfingstmontag: "Whit Monday", "Tag der Deutschen Einheit": "German Unity Day",
  "1. Weihnachtstag": "Christmas Day", "2. Weihnachtstag": "Boxing Day",
};

/** The banner text for a Berlin public holiday, or null on other days. We never say parking is free: some places charge daily and bans still apply. */
export function holidayNotice(dateISO: string, lang: Locale): string | null {
  const name = isHoliday(dateISO, "BE");
  if (!name) return null;
  return lang === "de"
    ? `Feiertag (${name}): Viele Bewirtschaftungszeiten gelten heute nicht, aber nicht alle. Halte- und Parkverbote können trotzdem gelten. Prüfe das Schild.`
    : `Public holiday (${EN[name] ?? name}): many paid-parking hours don't apply, but not all. Parking and stopping bans can still apply. Check the sign.`;
}
