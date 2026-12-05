/** Words for the driving panel (destination on the left, parking on the right). */
export const PANEL = {
  de: {
    toGo: "noch {d}", toSpot: "zum gewählten Platz", end: "Beenden", cancel: "Platz verwerfen", back: "Zurück zur Liste",
    show: "Parken in Details zeigen", arrived: "Angekommen", scan: "Schild scannen", note: "Regeln, keine freien Plätze",
    free: "Kostenlos", until: "Kostenlos bis {t}", limit: "Mit Zeitlimit", paid: "Gebührenpflichtig", garage: "Parkhaus / Parkplatz",
    noLimit: "ohne Zeitlimit", maxStay: "max. {n}", disc: "Parkscheibe", to: "bis {t}", from: "ab {t}",
    dir: { left: "links", right: "rechts", ahead: "voraus" },
  },
  en: {
    toGo: "{d} to go", toSpot: "to your chosen spot", end: "End", cancel: "Cancel spot", back: "Back to the list",
    show: "Show parking in detail", arrived: "You have arrived", scan: "Scan sign", note: "Rules, not empty spaces",
    free: "No charge", until: "No charge to {t}", limit: "Time limit", paid: "Paid", garage: "Car park",
    noLimit: "no time limit", maxStay: "max. {n}", disc: "parking disc", to: "until {t}", from: "from {t}",
    dir: { left: "on the left", right: "on the right", ahead: "ahead" },
  },
} as const;
