import type { Locale } from "@/lib/i18n/config";
import { localParts } from "@/lib/rules/time";

/**
 * Parking disc help. Sources: ADAC press release "Es darf nur die blau-weiße sein" (blue-and-white EU disc only; set to the next half hour after arrival;
 * turning it forward afterwards is prohibited) https://presse.adac.de/meldungen/adac-ev/recht/es-darf-nur-die-blau-weisse-sein-adac-erklaert-was-beim-thema-parkscheibe-wichtig-ist.html
 */
export interface DiscContent { title: string; steps: string[]; source: string; sourceUrl: string; setTo: string }

export const DISC: Record<Locale, DiscContent> = {
  de: {
    title: "So stellst du die Parkscheibe",
    setTo: "Pfeil auf",
    steps: [
      "Stelle den Pfeil auf die nächste halbe Stunde nach deiner Ankunft (Ankunft 13:05 → 13:30).",
      "Erlaubt ist nur die blau-weiße Parkscheibe nach EU-Norm, keine andere Farbe.",
      "Nach dem Parken nicht weiterdrehen. Das ist verboten.",
      "Gut lesbar hinter die Windschutzscheibe legen.",
    ],
    source: "Quelle: ADAC",
    sourceUrl: "https://presse.adac.de/meldungen/adac-ev/recht/es-darf-nur-die-blau-weisse-sein-adac-erklaert-was-beim-thema-parkscheibe-wichtig-ist.html",
  },
  en: {
    title: "How to set your parking disc",
    setTo: "Arrow at",
    steps: [
      "Set the arrow to the next half hour after you arrive (arrive 13:05 → 13:30).",
      "Only the blue-and-white EU parking disc is allowed, no other colour.",
      "Do not turn it forward after parking. That is prohibited.",
      "Put it clearly readable behind the windscreen.",
    ],
    source: "Source: ADAC",
    sourceUrl: "https://presse.adac.de/meldungen/adac-ev/recht/es-darf-nur-die-blau-weisse-sein-adac-erklaert-was-beim-thema-parkscheibe-wichtig-ist.html",
  },
};

/** Where the arrow goes: "HH:MM" in Berlin, and its angle on a 12-hour dial (0° = 12 o'clock, clockwise). */
export function discPosition(iso: string): { label: string; angle: number } {
  const p = localParts(new Date(iso));
  const h = Math.floor(p.minutes / 60), m = p.minutes % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return { label: `${two(h)}:${two(m)}`, angle: (((h % 12) * 60 + m) / 720) * 360 };
}
