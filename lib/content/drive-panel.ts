/** Words for the driving footer and the colour key above it. */
export const PANEL = {
  de: {
    voiceOn: "Ansagen an", voiceOff: "Ansagen aus", end: "Beenden", arrived: "Angekommen", scan: "Schild scannen",
    key: { free: "kostenlos", paid: "Gebühr/Limit", residents: "Anwohner", ban: "Verbot" }, noColour: "ohne Farbe: unbekannt",
    ahead: { free: "Kostenlos", paid: "Gebühr/Limit", residents: "Anwohner", left: "links", right: "rechts", here: "jetzt", none: "Noch kein bekannter Parkplatz an der Route", then: "Dann" },
  },
  en: {
    voiceOn: "Voice on", voiceOff: "Voice off", end: "End", arrived: "You have arrived", scan: "Scan sign",
    key: { free: "no charge", paid: "paid/limit", residents: "residents", ban: "no parking" }, noColour: "no colour: unknown",
    ahead: { free: "Free", paid: "Paid/limit", residents: "Residents", left: "left", right: "right", here: "now", none: "No known parking along the route yet", then: "Then" },
  },
} as const;
