import type { Locale } from "@/lib/i18n/config";

export const WALK: Record<Locale, { start: string; finding: string; left: string; here: string; noLoc: string; noRoute: string }> = {
  de: { start: "Zum Auto laufen", finding: "Suche deinen Standort …", left: "{d} · {t} zu Fuß", here: "Du bist beim Auto.", noLoc: "Dafür brauchen wir deinen Standort.", noRoute: "Luftlinie: {d}" },
  en: { start: "Walk back to the car", finding: "Finding your location …", left: "{d} · {t} on foot", here: "You are at the car.", noLoc: "We need your location for this.", noRoute: "Straight line: {d}" },
};
