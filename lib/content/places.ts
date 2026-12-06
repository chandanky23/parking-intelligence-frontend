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
    tag: { easy: "Easy to find a space", hard: "Hard to find a space", sign: "Sign differs from the map", machine: "Machine broken", ticket: "Got a ticket" },
  },
};
