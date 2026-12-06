import type { Locale } from "@/lib/i18n/config";

export interface PlacesText {
  save: string; saved: string; full: string; mine: string; favourites: string; history: string;
  now: string; soon: string; ok: string; remove: string; note: string; local: string;
  noFav: string; noHist: string; showMap: string; walk: string; rename: string; renameAsk: string; parkedFor: string; zone: string; unnamed: string;
  export: string; clear: string; clearAsk: string;
  /** map filter chips */
  mapFav: string; mapRecent: string; mapOnly: string; mapOnlyHint: string;
  /** ending a parking */
  endTitle: string; endSub: string; notePh: string; done: string; skip: string;
  tag: Record<"easy" | "hard" | "sign" | "machine" | "ticket", string>;
  /** sharing with other drivers */
  share: string; shareHint: string;
  community: { sign: string; machine: string; spots: string; found: string; full: string; closed: string; usualEasy: string; usualHard: string };
  /** quick reports from the street card */
  report: { title: string; found: string; full: string; closed: string; thanks: string; hint: string };
}

export const PLACES: Record<Locale, PlacesText> = {
  de: {
    save: "Favorit", saved: "Favorit", full: "Höchstens 20 Favoriten",
    mine: "Meine Orte", favourites: "Favoriten", history: "Verlauf",
    now: "{p}: Hier gilt jetzt Parkzone {z}. Prüfe, ob dein Parken oder dein Ausweis dazu passt.",
    soon: "{p}: Parkzone {z} startet am {d}.",
    ok: "Verstanden", remove: "Entfernen",
    note: "Parkzonen deiner Favoriten werden beim Öffnen der App auf deinem Gerät geprüft. Es gibt keine Push-Nachricht.",
    local: "Nur auf diesem Gerät gespeichert. Wenn du die Browserdaten löschst oder das Gerät wechselst, ist alles weg. Safari kann die Daten nach längerer Pause löschen, wenn die App nicht auf dem Home-Bildschirm liegt.",
    noFav: "Noch keine Favoriten. Tippe auf der Karte eine Straße an und dann auf „Favorit“.",
    noHist: "Noch nichts. Jedes „Ich parke hier“ erscheint hier.",
    showMap: "Auf der Karte", walk: "Hinlaufen", rename: "Umbenennen", renameAsk: "Name für diesen Ort", parkedFor: "{d} geparkt", zone: "Zone {z}", unnamed: "Parkplatz",
    export: "Exportieren (JSON)", clear: "Verlauf löschen", clearAsk: "Den ganzen Verlauf auf diesem Gerät löschen?",
    mapFav: "Favoriten", mapRecent: "Zuletzt", mapOnly: "Nur meine", mapOnlyHint: "Blendet alles andere auf der Karte aus",
    endTitle: "Wie war dieser Platz?", endSub: "Ein Tipp genügt, alles ist freiwillig und bleibt auf deinem Handy.", notePh: "Private Notiz (nur für dich)", done: "Speichern und beenden", skip: "Überspringen und beenden",
    share: "Anonym mit anderen Fahrern teilen", shareHint: "Nur Straße und Seite, ohne Standort, Verlauf oder Notiz. Strafzettel werden nie geteilt.",
    community: { sign: "{n} Fahrer sagen: Das Schild weicht hier von der Karte ab", machine: "{n} Fahrer melden: Der Parkautomat hier ist defekt", spots: "{easy} fanden hier leicht einen Platz, {hard} schwer", found: "Vor Kurzem wurde hier ein Platz gefunden", full: "Gerade als voll gemeldet", closed: "Gesperrt oder Baustelle gemeldet", usualEasy: "Um diese Uhrzeit ist hier meist leicht ein Platz zu finden", usualHard: "Um diese Uhrzeit ist hier meist schwer ein Platz zu finden" },
    report: { title: "Hier gerade etwas bemerkt?", found: "Platz gefunden", full: "Voll", closed: "Gesperrt / Baustelle", thanks: "Danke, anonym gemeldet", hint: "Nur Straße und Seite werden geteilt, ohne Standort." },
    tag: { easy: "Leicht einen Platz gefunden", hard: "Schwer einen Platz gefunden", sign: "Schild weicht von der Karte ab", machine: "Automat defekt", ticket: "Strafzettel bekommen" },
  },
  en: {
    save: "Favourite", saved: "Favourite", full: "20 favourites at most",
    mine: "My places", favourites: "Favourites", history: "History",
    now: "{p}: parking zone {z} now applies here. Check that your parking or permit fits it.",
    soon: "{p}: parking zone {z} starts on {d}.",
    ok: "Got it", remove: "Remove",
    note: "Parking zones at your favourites are checked on your device when you open the app. No push message is sent.",
    local: "Stored on this device only. If you clear your browser data or change phones, it is gone. Safari may delete it after a long break if the app is not on your home screen.",
    noFav: "No favourites yet. Tap a street on the map, then “Favourite”.",
    noHist: "Nothing yet. Every “I'll park here” appears here.",
    showMap: "On the map", walk: "Walk there", rename: "Rename", renameAsk: "Name for this place", parkedFor: "parked {d}", zone: "Zone {z}", unnamed: "Parking spot",
    export: "Export (JSON)", clear: "Clear history", clearAsk: "Delete the whole history on this device?",
    mapFav: "Favourites", mapRecent: "Recent", mapOnly: "Only mine", mapOnlyHint: "Hides everything else on the map",
    endTitle: "How was this spot?", endSub: "One tap is enough. Everything is optional and stays on your phone.", notePh: "Private note (only you see it)", done: "Save and end", skip: "Skip and end",
    share: "Share anonymously with other drivers", shareHint: "Only the street and side, with no location, history or note. Tickets are never shared.",
    community: { sign: "{n} drivers say the sign here differs from the map", machine: "{n} drivers report the ticket machine here is broken", spots: "{easy} found a space easily here, {hard} had a hard time", found: "Someone found a space here a moment ago", full: "Reported full just now", closed: "Reported closed or roadworks", usualEasy: "At this time of day it is usually easy to find a space here", usualHard: "At this time of day it is usually hard to find a space here" },
    report: { title: "Notice something here right now?", found: "Found a space", full: "Full", closed: "Closed / roadworks", thanks: "Thanks, reported anonymously", hint: "Only the street and side are shared, with no location." },
    tag: { easy: "Easy to find a space", hard: "Hard to find a space", sign: "Sign differs from the map", machine: "Machine broken", ticket: "Got a ticket" },
  },
};
