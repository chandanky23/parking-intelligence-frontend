import type { Locale } from "@/lib/i18n/config";
import type { SignReading } from "@/lib/rules/types";

type Sample = {
  id: "disc" | "nostop" | "residents";
  image: string;
  reading: (l: Locale) => SignReading;
};

const MO_SA = ["mo", "tu", "we", "th", "fr", "sa"] as const;

/** Pre-read sample signs. The verdict is still computed live by the rules engine. */
export const SAMPLES: Sample[] = [
  {
    id: "disc",
    image: "/demo/disc-2h.png",
    reading: (l) => ({
      kind: "parking_sign",
      signs: [
        { code: "315", name: l === "de" ? "Parken halb auf Gehwegen" : "Parking half on the pavement" },
        { code: "1040-32", name: l === "de" ? "Parkscheibe 2 Std." : "Parking disc 2 hours" },
      ],
      regulations: [
        { kind: "parking_allowed", placement: "half_pavement", arrow: "left" },
        { kind: "parking_disc", maxStayMinutes: 120 },
      ],
      detectedText: "P ← · 2 Std.",
      explanation:
        l === "de"
          ? "Parken ist erlaubt, mit zwei Rädern auf dem Gehweg, in Pfeilrichtung (links). Du musst eine Parkscheibe auslegen und darfst höchstens 2 Stunden parken – zu jeder Zeit, da keine Uhrzeiten angegeben sind."
          : "Parking is allowed with two wheels on the pavement, in the direction of the arrow (left). You must display a parking disc and may stay at most 2 hours – at all times, as no hours are shown.",
      warnings: [],
      confidence: "high",
    }),
  },
  {
    id: "nostop",
    image: "/demo/no-stopping.png",
    reading: (l) => ({
      kind: "parking_sign",
      signs: [{ code: "283", name: l === "de" ? "Absolutes Haltverbot" : "Absolute no stopping" }],
      regulations: [{ kind: "no_stopping" }],
      detectedText: "No stopping · No parking",
      explanation:
        l === "de"
          ? "Absolutes Haltverbot: Hier darfst du weder parken noch kurz halten – auch nicht zum Ein- oder Aussteigen. Abschleppen ist möglich."
          : "Absolute no stopping: you may neither park nor stop here, not even briefly to let people in or out. Towing is possible.",
      warnings: [],
      confidence: "high",
    }),
  },
  {
    id: "residents",
    image: "/demo/paid-residents.svg",
    reading: (l) => ({
      kind: "parking_sign",
      signs: [
        { code: "314", name: l === "de" ? "Parken" : "Parking" },
        { name: l === "de" ? "mit Parkschein Mo–Sa 9–20 h" : "with ticket Mon–Sat 9am–8pm" },
        { name: l === "de" ? "Bewohner mit Parkausweis Nr. 23 frei" : "Residents with permit no. 23 exempt" },
      ],
      regulations: [
        { kind: "parking_allowed" },
        {
          kind: "paid",
          when: [{ days: [...MO_SA], from: "09:00", to: "20:00", excludeHolidays: true }],
          exemptions: ["residents"],
          permitZone: "23",
        },
      ],
      detectedText: "P · mit Parkschein · werktags 9–20 h · Bewohner mit Parkausweis Nr. 23 frei",
      explanation:
        l === "de"
          ? "Parken ist erlaubt. Werktags (Mo–Sa, nicht an Feiertagen) von 9 bis 20 Uhr brauchst du einen Parkschein oder Handyparken. Bewohner mit Parkausweis Zone 23 parken kostenlos. Außerhalb dieser Zeiten ist Parken frei."
          : "Parking is allowed. On working days (Mon–Sat, not on public holidays) from 9am to 8pm you need a ticket or app payment. Residents with a zone 23 permit park for free. Outside these hours parking is free.",
      warnings: [],
      confidence: "high",
    }),
  },
];
