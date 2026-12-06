import type { Locale } from "./config";

/**
 * DRAFT legal texts. Set the LEGAL_* variables and have the texts reviewed before public launch.
 * Not legal advice.
 */
/**
 * Controller / Impressum details come from environment variables so they never land in git history:
 *   LEGAL_NAME, LEGAL_ADDRESS (one line, e.g. "Musterstraße 1, 10115 Berlin"), LEGAL_EMAIL
 * Set them in Vercel (Settings → Environment Variables) and redeploy; the legal pages are built at deploy time.
 */
const env = (key: string, fallback: string) =>
  process.env[key]?.trim() || fallback;
export const OWNER = {
  name: env("LEGAL_NAME", "[Vorname Nachname]"),
  address: env("LEGAL_ADDRESS", "[Straße Nr., PLZ Berlin]"),
  email: env("LEGAL_EMAIL", "[kontakt@example.com]"),
};

type Section = { h: string; p: string[] };

export const privacy: Record<Locale, Section[]> = {
  de: [
    {
      h: "Verantwortlicher",
      p: [
        `${OWNER.name}, ${OWNER.address}, ${OWNER.email}. Private, nicht-kommerzielle Test-App.`,
      ],
    },
    {
      h: "Was immer verarbeitet wird (Art. 6 Abs. 1 lit. b/f DSGVO)",
      p: [
        "Fotos von Schildern: werden zur Auswertung an Google Gemini (Google Ireland / Google LLC, bezahlter API-Tarif, keine Nutzung zum Training durch Google) gesendet und von uns nicht gespeichert – außer du willigst in „KI-Training“ ein.",
        "Ergebnis der Auswertung (Text der Schilder, Regeln) wird mit einer anonymen Nutzer-ID gespeichert, damit du es erneut öffnen kannst.",
        "Anonyme Nutzer-ID (Supabase, Server in Frankfurt): technisch notwendig für Ergebnisse und Tageslimits. Keine E-Mail, kein Name.",
        "Missbrauchsschutz: täglich wechselnder, gesalzener Hash aus IP-Adresse und Browserkennung. Die IP-Adresse selbst wird nicht gespeichert.",
        "Standort: nur wenn du „Ich parke hier“ wählst (um deinen Parkplatz zu speichern bzw. zu teilen) oder die Parkkarte öffnest. Für die Karte bleibt deine Position auf deinem Gerät; angefragt wird nur die Kartendatei deiner ca. 1-km-Umgebung.",
        "Route auf der Karte („Hinfahren“): Start- und Zielpunkt werden über unseren Server an einen Routing-Dienst auf OpenStreetMap-Daten (FOSSGIS, Deutschland) gesendet, um die Route zu berechnen. Wir speichern sie nicht. Während der Fahrt bleibt deine Position auf deinem Gerät.",
        "Fußweg zum Auto („Zum Auto laufen“): Dein Standort und der Parkplatz werden auf dieselbe Weise an den Routing-Dienst gesendet, um den Fußweg zu berechnen, und nicht gespeichert. Die Kompassrichtung deines Handys wird nur auf dem Gerät genutzt, um die Karte zu drehen.",
        "Favoriten und Parkverlauf (max. 200 Einträge): werden nur auf deinem Gerät gespeichert und dort auf Änderungen der Parkzonen geprüft. Du kannst sie unter „Meine Orte“ exportieren und löschen.",
        "„Hast du einen Parkplatz bekommen?“: Nur wenn du antwortest, speichern wir die Antwort mit der Straße (Kennung und Seite), deiner Auswahl und einem optionalen Text (max. 140 Zeichen), ohne Koordinaten und ohne Bewegungsspur. Aufbewahrung 13 Monate. Der Text wird niemandem angezeigt.",
        "Meldungen zu einer Straße (freiwillig): Nur wenn du ausdrücklich „Anonym mit anderen Fahrern teilen“ ankreuzt (beim Beenden des Parkens) oder auf der Straßenkarte selbst „Platz gefunden“, „Voll“ oder „Gesperrt / Baustelle“ antippst, speichern wir pro Meldung die Straße (Kennung und Seite), die Art der Meldung und die Stunde, ohne Koordinaten, ohne Verlauf und ohne Text. Strafzettel und deine Notiz werden nie geteilt. Dieselbe Meldung zählt pro Gerät und Tag nur einmal. Anderen angezeigt wird eine Meldung erst, wenn mindestens drei verschiedene Geräte sie gemacht haben (bei „Platz gefunden“, „Voll“ und „Gesperrt“ zwei), und diese kurzlebigen Meldungen verschwinden nach 45 Minuten, 2 bzw. 12 Stunden. Aufbewahrung 13 Monate",
        "Offline-Speicher der Karte: Straßendaten und Kartenausschnitte, die du angesehen hast, werden auf deinem Gerät zwischengespeichert (Service Worker), damit die Karte bei schwachem Empfang weiter funktioniert. Das bleibt auf deinem Gerät.",
        "Beweisfotos (optional): Fotos, die du in der App machst, werden nur auf deinem Gerät gespeichert (IndexedDB), mit Datum und Uhrzeit versehen und nach 30 Tagen gelöscht. Sie werden nicht hochgeladen. Nur wenn du „Teilen“ wählst, verlassen sie dein Gerät, und zwar dorthin, wohin du sie schickst.",
        "Adresssuche auf der Karte: Der eingegebene Text wird über unseren Server an den Suchdienst Photon (komoot, Deutschland) gesendet, um den Ort zu finden. Wir speichern ihn nicht; deine IP-Adresse wird nicht weitergegeben.",
      ],
    },
    {
      h: "Was nur mit Einwilligung verarbeitet wird (Art. 6 Abs. 1 lit. a DSGVO, § 25 TDDDG)",
      p: [
        "Nutzungsereignisse mit deiner anonymen ID (z. B. Scan gestartet, Ergebnis, Feedback) – zur Verbesserung der App.",
        "Genaue Standorte von Scans/Parkplätzen – um Straßendaten (z. B. wann welche Straßen nutzbar sind) aufzubauen.",
        "Fotos & Ergebnisse für KI-Training – zur Bewertung und zum Training der in dieser App genutzten KI-Modelle.",
        "Du kannst Einwilligungen jederzeit in den Einstellungen widerrufen.",
      ],
    },
    {
      h: "Speicherdauer",
      p: [
        "Rohereignisse 13 Monate, danach nur anonyme Summen. Parkplätze 30 Tage nach Ende. Inaktive anonyme Konten nach 13 Monaten.",
      ],
    },
    {
      h: "Empfänger / Auftragsverarbeiter",
      p: [
        "Vercel (Hosting, Region Frankfurt), Supabase (Datenbank, Frankfurt), Google (Gemini-KI). Kartenausschnitte werden von OpenStreetMap geladen.",
      ],
    },
    {
      h: "Deine Rechte",
      p: [
        "Auskunft, Export (Einstellungen → Export), Löschung (Einstellungen → Meine Daten löschen), Berichtigung, Widerspruch, Beschwerde bei einer Aufsichtsbehörde (z. B. Berliner Beauftragte für Datenschutz und Informationsfreiheit).",
      ],
    },
    {
      h: "KI-Hinweis",
      p: [
        "Schild-Auswertungen werden von einer KI erstellt und können Fehler enthalten. Maßgeblich ist das Schild vor Ort.",
      ],
    },
  ],
  en: [
    {
      h: "Controller",
      p: [
        `${OWNER.name}, ${OWNER.address}, ${OWNER.email}. Private, non-commercial test app.`,
      ],
    },
    {
      h: "Always processed (Art. 6(1)(b)/(f) GDPR)",
      p: [
        "Sign photos: sent to Google Gemini (Google Ireland / Google LLC, paid API tier, not used by Google for training) to read them, and not stored by us – unless you consent to “AI training”.",
        "The reading result (sign text, rules) is stored with an anonymous user ID so you can reopen it.",
        "Anonymous user ID (Supabase, servers in Frankfurt): technically necessary for results and daily limits. No email, no name.",
        "Abuse protection: a daily-rotating, salted hash of IP address and browser string. The IP address itself is not stored.",
        "Location: only when you choose “I'll park here” (to save/share your spot) or open the parking map. For the map, your position stays on your device; only the map file of your ~1 km area is requested.",
        "Route on the map (“Drive here”): the start and end points are sent through our server to a routing service on OpenStreetMap data (FOSSGIS, Germany) to calculate the route. We do not store them. While you drive, your position stays on your device.",
        "Walking back to the car: your location and the parking spot are sent to the routing service the same way to calculate the walking route, and are not stored. Your phone's compass direction is used only on the device, to turn the map.",
        "Favourites and parking history (max. 200 entries): stored only on your device and checked there for parking zone changes. You can export and delete them under “My places”.",
        "“Did you get a parking spot?”: only if you answer do we store the answer with the street (id and side), your choices and an optional text (max. 140 characters), with no coordinates and no movement track. Kept for 13 months. The text is not shown to anyone.",
        "Reports about a street (optional): only if you expressly tick “Share anonymously with other drivers” (when ending a parking) or tap “Found a space”, “Full” or “Closed / roadworks” on the street card itself, we store for each report the street (id and side), the kind of report and the hour, with no coordinates, no history and no text. Tickets and your note are never shared. The same report counts once per device and day. A report is shown to others only once at least three different devices made it (two for “Found a space”, “Full” and “Closed”), and these short-lived reports disappear after 45 minutes, 2 hours and 12 hours. Kept for 13 months",
        "Offline cache of the map: street data and map pieces you looked at are kept on your device (service worker) so the map keeps working with a weak signal. This stays on your device.",
        "Proof photos (optional): photos you take in the app are stored only on your device (IndexedDB), get a date and time on them and are deleted after 30 days. They are not uploaded. They only leave your device if you choose “Share”, and then only to where you send them.",
        "Address search on the map: the text you type is sent through our server to the Photon search service (komoot, Germany) to find the place. We do not store it; your IP address is not passed on.",
      ],
    },
    {
      h: "Only with your consent (Art. 6(1)(a) GDPR, § 25 TDDDG)",
      p: [
        "Usage events linked to your anonymous ID (e.g. scan started, result, feedback) – to improve the app.",
        "Precise scan/parking locations – to build street data (e.g. which streets are usable when).",
        "Photos & results for AI training – to evaluate and train the AI models used in this app.",
        "You can withdraw consent any time in Settings.",
      ],
    },
    {
      h: "Retention",
      p: [
        "Raw events 13 months, then only anonymous totals. Spots 30 days after ending. Inactive anonymous accounts after 13 months.",
      ],
    },
    {
      h: "Recipients / processors",
      p: [
        "Vercel (hosting, Frankfurt region), Supabase (database, Frankfurt), Google (Gemini AI). Map tiles are loaded from OpenStreetMap.",
      ],
    },
    {
      h: "Your rights",
      p: [
        "Access, export (Settings → Export), erasure (Settings → Delete my data), rectification, objection, complaint to a supervisory authority (e.g. Berlin Commissioner for Data Protection).",
      ],
    },
    {
      h: "AI notice",
      p: [
        "Sign readings are generated by AI and may contain mistakes. The sign on site always applies.",
      ],
    },
  ],
};

export const imprint: Record<Locale, Section[]> = {
  de: [
    { h: "Angaben gemäß § 5 DDG", p: [OWNER.name, OWNER.address] },
    { h: "Kontakt", p: [OWNER.email] },
    {
      h: "Hinweis",
      p: [
        "Private, nicht-kommerzielle Test-App. Keine Gewähr für die Richtigkeit der Auswertungen.",
      ],
    },
  ],
  en: [
    { h: "Information according to § 5 DDG", p: [OWNER.name, OWNER.address] },
    { h: "Contact", p: [OWNER.email] },
    {
      h: "Note",
      p: [
        "Private, non-commercial test app. No guarantee for the accuracy of readings.",
      ],
    },
  ],
};
