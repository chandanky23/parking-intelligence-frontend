import type { Locale } from "@/lib/i18n/config";
import type { Step } from "@/lib/drive/route";

export const NAV = {
  de: { recentre: "Zentrieren", key: { free: "Frei", paid: "Gebühr", residents: "Anwohner", ban: "Verbot" }, exit: "Beenden", then: "Dann", arrive: "an {t}", safety: "Handy in die Halterung, während der Fahrt nicht bedienen. Schilder und Verkehr gehen vor.", street: "Straße", number: "Nr.", postcode: "PLZ", parts: "Adresse bearbeiten" },
  en: { recentre: "Re-centre", key: { free: "Free", paid: "Paid", residents: "Residents", ban: "No parking" }, exit: "Exit", then: "Then", arrive: "arrive {t}", safety: "Put the phone in a mount and don't touch it while driving. Signs and traffic come first.", street: "Street", number: "No.", postcode: "Postcode", parts: "Edit address" },
} as const;

export const ARROW: Record<string, string> = { left: "←", right: "→", "slight left": "↖", "slight right": "↗", "sharp left": "↙", "sharp right": "↘", uturn: "↶", straight: "↑" };
const WORDS: Record<Locale, Record<string, string>> = {
  de: { left: "Links abbiegen", right: "Rechts abbiegen", "slight left": "Leicht links", "slight right": "Leicht rechts", "sharp left": "Scharf links", "sharp right": "Scharf rechts", uturn: "Wenden", straight: "Geradeaus" },
  en: { left: "Turn left", right: "Turn right", "slight left": "Bear left", "slight right": "Bear right", "sharp left": "Sharp left", "sharp right": "Sharp right", uturn: "Make a U-turn", straight: "Straight on" },
};

/** Arrow, what to do, and where it leads (street, else road number, plus the signposted destination). */
export function turnText(t: Step, lang: Locale): { arrow: string; action: string; road: string; toward: string } {
  const road = t.name || t.ref || "";
  const toward = t.dest ?? "";
  if (t.type === "arrive") return { arrow: "◉", action: lang === "de" ? "Ziel" : "Destination", road, toward };
  if (t.type === "roundabout" || t.type === "rotary") {
    const exit = t.exit ? (lang === "de" ? `, ${t.exit}. Ausfahrt` : `, exit ${t.exit}`) : "";
    return { arrow: "↻", action: `${lang === "de" ? "Kreisverkehr" : "Roundabout"}${exit}`, road, toward };
  }
  const m = ARROW[t.modifier] ? t.modifier : "straight";
  return { arrow: ARROW[m], action: WORDS[lang][m], road, toward };
}
