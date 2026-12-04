import type { Locale } from "@/lib/i18n/config";

export const PLACES: Record<Locale, { save: string; saved: string; full: string; title: string; now: string; soon: string; ok: string; remove: string; note: string }> = {
  de: {
    save: "Ort merken", saved: "Gemerkt", full: "Höchstens 5 Orte",
    title: "Gemerkte Orte",
    now: "Hier gilt jetzt Parkzone {z}. Prüfe, ob dein Parken oder dein Ausweis dazu passt.",
    soon: "Parkzone {z} startet am {d}.",
    ok: "Verstanden", remove: "Entfernen",
    note: "Wird beim Öffnen der App auf deinem Gerät geprüft. Es gibt keine Push-Nachricht.",
  },
  en: {
    save: "Save place", saved: "Saved", full: "5 places at most",
    title: "Saved places",
    now: "Parking zone {z} now applies here. Check that your parking or permit fits it.",
    soon: "Parking zone {z} starts on {d}.",
    ok: "Got it", remove: "Remove",
    note: "Checked on your device when you open the app. No push message is sent.",
  },
};
