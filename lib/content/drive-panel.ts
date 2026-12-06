/** Words for the driving footer and the colour key above it. */
export const PANEL = {
  de: {
    speedLimit: "Tempolimit", voiceOn: "Ansagen an", voiceOff: "Ansagen aus", end: "Beenden", arrived: "Angekommen", scan: "Schild scannen",
    key: { free: "kostenlos", paid: "Gebühr/Limit", residents: "Anwohner", ban: "Verbot" }, noColour: "ohne Farbe: unbekannt",
    ahead: { phrase: { free: "Kostenlos parken", paid: "Parken gegen Gebühr", residents: "Nur Anwohnerparken" }, side: { left: "links", right: "rechts", both: "auf beiden Seiten" }, here: "jetzt", inD: "in {d}", none: "Noch kein bekannter Parkplatz an der Route", then: "Dann", flag: { found: "Platz kürzlich gefunden", full: "als voll gemeldet", closed: "Sperrung gemeldet" } },
  },
  en: {
    speedLimit: "Speed limit", voiceOn: "Voice on", voiceOff: "Voice off", end: "End", arrived: "You have arrived", scan: "Scan sign",
    key: { free: "no charge", paid: "paid/limit", residents: "residents", ban: "no parking" }, noColour: "no colour: unknown",
    ahead: { phrase: { free: "Free parking", paid: "Paid parking", residents: "Residents-only parking" }, side: { left: "on the left", right: "on the right", both: "on both sides" }, here: "now", inD: "in {d}", none: "No known parking along the route yet", then: "Then", flag: { found: "space found recently", full: "reported full", closed: "closure reported" } },
  },
} as const;
