/**
 * Sign guide ("Schilder-Lexikon") content. Every statement is based on the official text of the StVO
 * (gesetze-im-internet.de: Anlage 2 lfd. Nr. 62, 63, 14, 15, 15.1, 66, 74; Anlage 3 Abschnitt 3; §§ 12, 13), checked 2026-11-30.
 * Examples are illustrative combinations; real signs differ in hours, zones and wording. Not legal advice.
 */
import type { Day, Regulation } from "@/lib/rules/types";

export type Group = "forbid" | "allow" | "panel" | "marking" | "rule";
type L = { de: string; en: string };
type LL = { de: string[]; en: string[] };

export type Visual =
  | { t: "no-stopping" }
  | { t: "no-parking" }
  | { t: "zone-no-parking" }
  | { t: "parking" }
  | { t: "parking-zone" }
  | { t: "parking-pavement" }
  | { t: "bus-stop" }
  | { t: "badge"; text: string }
  | { t: "zigzag" }
  | { t: "bays" }
  | { t: "zebra" }
  | { t: "panel"; lines: string[]; icon?: "disc" | "wheelchair" | "plug" | "arrows" }
  | { t: "rule"; glyph: string };

export type ExampleSpec =
  | { regs: Regulation[]; label: L }
  | { dynamic: "temporary"; label: L };

export interface CatalogEntry {
  id: string;
  group: Group;
  /** Official sign number; only set for numbers in VERIFIED_CODES. */
  code?: string;
  visual: Visual;
  name: L;
  meaning: L;
  points: LL;
  source?: string;
  example?: ExampleSpec;
}

const MO_FR: Day[] = ["mo", "tu", "we", "th", "fr"];
const MO_SA: Day[] = ["mo", "tu", "we", "th", "fr", "sa"];

export const CATALOG: CatalogEntry[] = [
  // ── Prohibitions ─────────────────────────────────────────────────────────────
  {
    id: "283", group: "forbid", code: "283", visual: { t: "no-stopping" },
    name: { de: "Absolutes Haltverbot", en: "Absolute no stopping" },
    meaning: {
      de: "Auf der Fahrbahn darfst du hier weder halten noch parken, auch nicht kurz zum Ein- oder Aussteigen.",
      en: "You may neither stop nor park on the carriageway here, not even briefly to let people in or out.",
    },
    points: {
      de: [
        "Gilt nur auf der Straßenseite, auf der das Schild steht, bis zur nächsten Kreuzung oder Einmündung oder bis eine andere Regelung gilt.",
        "Pfeile im Schild können Anfang und Ende der Verbotsstrecke zeigen.",
        "Mit Zusatzzeichen kann das Verbot auch den Seitenstreifen einschließen oder nur ihn betreffen.",
        "Mobile, vorübergehende Haltverbote heben Schilder auf, die das Parken erlauben.",
      ],
      en: [
        "Applies only on the side of the street where the sign stands, up to the next intersection or junction, or until another rule applies.",
        "Arrows in the sign can mark the start and end of the restricted stretch.",
        "A supplementary panel can extend the ban to the hard shoulder or restrict it to the shoulder only.",
        "Mobile, temporary stopping bans override signs that allow parking.",
      ],
    },
    source: "StVO Anlage 2, lfd. Nr. 62",
    example: { regs: [{ kind: "no_stopping" }], label: { de: "ohne Zusatzzeichen", en: "without a panel" } },
  },
  {
    id: "286", group: "forbid", code: "286", visual: { t: "no-parking" },
    name: { de: "Eingeschränktes Haltverbot", en: "Restricted stopping ban (no parking)" },
    meaning: {
      de: "Du darfst höchstens 3 Minuten halten, nur zum Ein- oder Aussteigen oder zum Be- und Entladen. Parken ist verboten.",
      en: "You may stop for at most 3 minutes, only to let people in or out or to load and unload. Parking is prohibited.",
    },
    points: {
      de: [
        "Als Parken gilt: das Fahrzeug verlassen oder länger als 3 Minuten halten (§ 12 Abs. 2 StVO).",
        "Ladegeschäfte müssen ohne Verzögerung erledigt werden.",
        "Gilt nur auf der Straßenseite des Schilds, bis zur nächsten Kreuzung oder Einmündung oder einer anderen Regelung.",
        "Zusatzzeichen können Zeiten festlegen und z. B. Bewohner oder Schwerbehinderte ausnehmen.",
      ],
      en: [
        "Parking means: leaving the vehicle or stopping for more than 3 minutes (§ 12(2) StVO).",
        "Loading and unloading must be done without delay.",
        "Applies only on the side of the sign, up to the next intersection or junction or another rule.",
        "Supplementary panels can set times and exempt, for example, residents or severely disabled drivers.",
      ],
    },
    source: "StVO Anlage 2, lfd. Nr. 63",
    example: {
      regs: [{ kind: "no_parking", when: [{ days: MO_FR, from: "07:00", to: "19:00" }] }],
      label: { de: "286 mit Zusatzzeichen „Mo–Fr 7–19 h“", en: "286 with panel “Mon–Fri 7am–7pm”" },
    },
  },
  {
    id: "290", group: "forbid", code: "290.1", visual: { t: "zone-no-parking" },
    name: { de: "Eingeschränktes Haltverbot für eine Zone", en: "Restricted stopping ban zone" },
    meaning: {
      de: "In der ganzen Zone darfst du höchstens 3 Minuten halten. Parken ist nur erlaubt, wo Zusatzzeichen oder Schilder es zulassen.",
      en: "In the whole zone you may stop for at most 3 minutes. Parking is only allowed where panels or signs permit it.",
    },
    points: {
      de: [
        "Gilt auf allen öffentlichen Verkehrsflächen der Zone, sofern nichts anderes angezeigt ist.",
        "Zusatzzeichen können das Parken für Bewohner mit Parkausweis oder mit Parkschein/Parkscheibe erlauben.",
        "Zusatzzeichen können auch elektrisch betriebene Fahrzeuge begünstigen.",
        "Zeichen 290.1 markiert den Beginn der Zone, Zeichen 290.2 das Ende.",
      ],
      en: [
        "Applies on all public traffic areas of the zone unless indicated otherwise.",
        "Panels can allow parking for residents with a permit or with a parking ticket/disc.",
        "Panels can also favour electric vehicles.",
        "Sign 290.1 marks the start of the zone, sign 290.2 the end.",
      ],
    },
    source: "StVO Anlage 2, Zeichen 290.1 / 290.2",
    example: {
      regs: [{ kind: "no_parking", exemptions: ["residents"], permitZone: "23" }],
      label: { de: "mit „Bewohner mit Parkausweis Nr. 23 frei“", en: "with “Residents with permit no. 23 exempt”" },
    },
  },
  {
    id: "224", group: "forbid", code: "224", visual: { t: "bus-stop" },
    name: { de: "Haltestelle", en: "Bus or tram stop" },
    meaning: {
      de: "Bis zu 15 m vor und hinter dem Zeichen darfst du nicht parken.",
      en: "You may not park up to 15 m before and after the sign.",
    },
    points: {
      de: [
        "Das Zeichen kennzeichnet eine Haltestelle des Linienverkehrs und für Schulbusse.",
        "Mit dem Zusatzzeichen „Schulbus“ (mit Zeitangabe) gilt die Haltestelle nur für Schulbusse.",
      ],
      en: [
        "The sign marks a stop for scheduled services and school buses.",
        "With the panel “Schulbus” (with times) the stop is for school buses only.",
      ],
    },
    source: "StVO Anlage 2, lfd. Nr. 14",
    example: { regs: [{ kind: "no_parking" }], label: { de: "im Bereich von 15 m", en: "within the 15 m zone" } },
  },
  {
    id: "229", group: "forbid", code: "229", visual: { t: "badge", text: "TAXI" },
    name: { de: "Taxenstand", en: "Taxi rank" },
    meaning: {
      de: "An Taxenständen darfst du nicht halten, ausgenommen sind Taxen, die für Fahrgäste bereitstehen.",
      en: "You may not stop at taxi ranks, except for taxis waiting for passengers.",
    },
    points: {
      de: ["Die Länge wird durch die Zahl der vorgesehenen Taxen, durch Pfeile oder durch eine Grenzmarkierung angegeben."],
      en: ["The length is shown by the number of taxis provided for, by arrows, or by a boundary marking."],
    },
    source: "StVO Anlage 2, lfd. Nr. 15",
    example: { regs: [{ kind: "taxi_only" }], label: { de: "Taxenstand", en: "taxi rank" } },
  },
  {
    id: "230", group: "forbid", code: "230", visual: { t: "badge", text: "LADEN" },
    name: { de: "Ladebereich", en: "Loading zone" },
    meaning: {
      de: "Halten und Parken sind nur zum Be- und Entladen von Fahrzeugen erlaubt.",
      en: "Stopping and parking are only allowed for loading and unloading vehicles.",
    },
    points: {
      de: [
        "Be- und Entladen muss ohne Verzögerung erfolgen.",
        "Die Länge wird durch Pfeile oder durch Markierung gekennzeichnet.",
      ],
      en: ["Loading and unloading must be done without delay.", "The length is marked by arrows or by a marking."],
    },
    source: "StVO Anlage 2, lfd. Nr. 15.1",
    example: { regs: [{ kind: "loading_only" }], label: { de: "Ladebereich", en: "loading zone" } },
  },

  // ── Parking allowed ──────────────────────────────────────────────────────────
  {
    id: "314", group: "allow", code: "314", visual: { t: "parking" },
    name: { de: "Parken", en: "Parking" },
    meaning: { de: "Hier darfst du parken.", en: "You may park here." },
    points: {
      de: [
        "Zusatzzeichen können die Erlaubnis nach Dauer, Fahrzeugart, für Bewohner mit Parkausweis oder auf Parken mit Parkschein oder Parkscheibe beschränken.",
        "Ein Zusatzzeichen mit Parkscheibe (Bild 318) und Stundenzahl schreibt Parken mit Parkscheibe bis zur Höchstdauer vor.",
        "Ein Zusatzzeichen mit Rollstuhlfahrersinnbild kann die Erlaubnis beschränken.",
        "Elektrofahrzeuge und Carsharing-Fahrzeuge können durch Zusatzzeichen bevorrechtigt sein.",
      ],
      en: [
        "Panels can limit the permission by duration, vehicle type, to residents with a permit, or to parking with a ticket or disc.",
        "A panel with the parking disc (Bild 318) and a number of hours requires a disc and sets the maximum stay.",
        "A panel with a wheelchair symbol can restrict the permission.",
        "Electric and car-sharing vehicles can be given priority by panels.",
      ],
    },
    source: "StVO Anlage 3, Abschnitt 3, Zeichen 314",
    example: { regs: [{ kind: "parking_allowed" }], label: { de: "ohne Zusatzzeichen", en: "without a panel" } },
  },
  {
    id: "314-1", group: "allow", code: "314.1", visual: { t: "parking-zone" },
    name: { de: "Parkraumbewirtschaftungszone", en: "Paid-parking zone" },
    meaning: {
      de: "In der Zone darfst du nur mit Parkschein oder Parkscheibe parken, soweit Halten und Parken nicht verboten ist.",
      en: "In the zone you may only park with a parking ticket or disc, unless stopping or parking is prohibited.",
    },
    points: {
      de: [
        "Die Erlaubnis gilt nur, wenn Parkschein, Parkscheibe oder Parkausweis gut lesbar ausgelegt oder angebracht ist.",
        "Bewohner mit Parkausweis können per Zusatzzeichen von Parkschein oder Parkscheibe freigestellt sein.",
        "Zusatzzeichen können Elektrofahrzeuge begünstigen.",
        "Zeichen 314.1 markiert den Beginn, 314.2 das Ende der Zone. Zeiten und Gebühren stehen auf Zusatzzeichen oder am Automaten; sie unterscheiden sich je nach Zone.",
      ],
      en: [
        "The permission only applies if the ticket, disc or permit is clearly visible in the vehicle.",
        "Residents with a permit can be exempted from ticket or disc by a panel.",
        "Panels can favour electric vehicles.",
        "Sign 314.1 marks the start, 314.2 the end of the zone. Hours and fees are on panels or at the machine and differ per zone.",
      ],
    },
    source: "StVO Anlage 3, Zeichen 314.1 / 314.2; § 13",
    example: {
      regs: [{
        kind: "paid",
        when: [{ days: MO_SA, from: "09:00", to: "20:00", excludeHolidays: true }],
        exemptions: ["residents"], permitZone: "23",
      }],
      label: { de: "Parkschein Mo–Sa 9–20 h, Bewohner Nr. 23 frei", en: "ticket Mon–Sat 9am–8pm, residents no. 23 exempt" },
    },
  },
  {
    id: "315", group: "allow", code: "315", visual: { t: "parking-pavement" },
    name: { de: "Parken auf Gehwegen", en: "Parking on the pavement" },
    meaning: {
      de: "Du darfst auf dem Gehweg parken, aber nicht mit Fahrzeugen über 2,8 t, und nur so, wie das Zeichen es zeigt.",
      en: "You may park on the pavement, but not with vehicles over 2.8 t, and only in the way the sign shows.",
    },
    points: {
      de: [
        "Die gezeigte Aufstellungsart (z. B. längs oder halb auf dem Gehweg) ist einzuhalten.",
        "Auch hier können Zusatzzeichen Dauer, Fahrzeugarten, Bewohner, Parkschein oder Parkscheibe vorschreiben.",
        "Ist Gehwegparken erlaubt, nur den rechten Gehweg benutzen, in Einbahnstraßen den rechten oder linken (§ 12 Abs. 4a).",
      ],
      en: [
        "The shown arrangement (e.g. lengthways or half on the pavement) must be followed.",
        "Panels can again set duration, vehicle types, residents, ticket or disc.",
        "Where pavement parking is allowed, use only the right-hand pavement, or either side in one-way streets (§ 12(4a)).",
      ],
    },
    source: "StVO Anlage 3, Zeichen 315; § 12",
    example: { regs: [{ kind: "parking_allowed", placement: "pavement" }], label: { de: "ohne Zusatzzeichen", en: "without a panel" } },
  },
  {
    id: "74", group: "allow", visual: { t: "bays" },
    name: { de: "Parkflächenmarkierung", en: "Parking bay markings" },
    meaning: {
      de: "Markierte Parkflächen erlauben das Parken, auf Gehwegen aber nur Fahrzeugen bis 2,8 t. Die markierte Aufstellung musst du einhalten.",
      en: "Marked parking bays allow parking, on pavements only for vehicles up to 2.8 t. You must follow the marked arrangement.",
    },
    points: {
      de: [
        "Sind Parkflächen erkennbar abgegrenzt, wird damit angeordnet, wie Fahrzeuge aufzustellen sind.",
        "Wo die Fläche mit durchgehenden Linien markiert ist, darf diese überfahren werden.",
      ],
      en: [
        "If bays are visibly marked, this prescribes how vehicles must be arranged.",
        "Where the bay is marked with continuous lines, you may drive over them.",
      ],
    },
    source: "StVO Anlage 2, lfd. Nr. 74",
    example: { regs: [{ kind: "parking_allowed" }], label: { de: "markierte Fläche", en: "marked bay" } },
  },

  // ── Supplementary panels ─────────────────────────────────────────────────────
  {
    id: "p-time", group: "panel", visual: { t: "panel", lines: ["werktags", "8–18 h"] },
    name: { de: "Zeitliche Beschränkung (Tage und Uhrzeit)", en: "Time restriction (days and hours)" },
    meaning: {
      de: "Die Regel gilt nur zu den angegebenen Zeiten. Außerhalb davon gilt sie nicht.",
      en: "The rule only applies at the stated times. Outside them it does not apply.",
    },
    points: {
      de: [
        "Typisch: „Mo–Fr 7–19 h“ oder „werktags 8–18 h“.",
        "„werktags“ gilt nicht an Sonn- und Feiertagen; „Mo–Fr“ nennt feste Wochentage.",
        "Die App prüft für Berlin die Wochentage und die gesetzlichen Feiertage.",
      ],
      en: [
        "Typical: “Mo–Fr 7–19 h” or “werktags 8–18 h”.",
        "“werktags” (working days) does not apply on Sundays and public holidays; “Mo–Fr” names fixed weekdays.",
        "The app checks weekdays and Berlin public holidays.",
      ],
    },
    source: "Verkehrszeichenkatalog (Zusatzzeichen)",
    example: {
      regs: [{ kind: "no_parking", when: [{ days: MO_SA, from: "08:00", to: "18:00", excludeHolidays: true }] }],
      label: { de: "286 mit „werktags 8–18 h“", en: "286 with “werktags 8–18 h”" },
    },
  },
  {
    id: "p-disc", group: "panel", visual: { t: "panel", lines: ["2 Std."], icon: "disc" },
    name: { de: "Parkscheibe mit Höchstdauer (Bild 318)", en: "Parking disc with maximum stay (Bild 318)" },
    meaning: {
      de: "Du musst eine gut lesbare Parkscheibe auslegen und darfst höchstens die angegebene Zeit parken.",
      en: "You must display a clearly readable parking disc and may park for at most the stated time.",
    },
    points: {
      de: [
        "Der Zeiger gehört auf den Strich der halben Stunde, die auf den Zeitpunkt des Anhaltens folgt (§ 13 Abs. 2 StVO).",
        "Beispiel: Du kommst um 10:10 an, also stellst du 10:30 ein. Bei 2 Std. darfst du bis 12:30 bleiben.",
        "Zum Ein- oder Aussteigen und zum Be- oder Entladen muss die Scheibe nicht benutzt werden.",
      ],
      en: [
        "Set the pointer to the half-hour mark that follows the moment you stop (§ 13(2) StVO).",
        "Example: you arrive at 10:10, so you set 10:30. With 2 hours you may stay until 12:30.",
        "You do not need the disc for boarding or for loading and unloading.",
      ],
    },
    source: "StVO § 13 Abs. 2 und 4",
    example: { regs: [{ kind: "parking_disc", maxStayMinutes: 120 }], label: { de: "314 mit Parkscheibe „2 Std.“", en: "314 with parking disc “2 hrs”" } },
  },
  {
    id: "p-ticket", group: "panel", visual: { t: "panel", lines: ["mit Parkschein", "Mo–Sa 9–20 h"] },
    name: { de: "Parkschein (Parkscheinautomat oder App)", en: "Parking ticket (machine or app)" },
    meaning: {
      de: "Du brauchst einen gültigen Parkschein, zu den angegebenen Zeiten.",
      en: "You need a valid parking ticket, during the stated times.",
    },
    points: {
      de: [
        "Am Automaten muss der Parkschein von außen gut lesbar im Fahrzeug liegen.",
        "Wo elektronische Bezahlung (z. B. Handy) möglich ist, muss kein Schein ausgelegt werden (§ 13 Abs. 3 StVO).",
        "Ist der Automat defekt, darf nur bis zur Höchstparkdauer geparkt werden und die Parkscheibe ist zu verwenden.",
      ],
      en: [
        "At a machine, the ticket must be clearly readable from outside, inside the vehicle.",
        "Where electronic payment (e.g. by phone) is possible, no ticket needs to be displayed (§ 13(3) StVO).",
        "If the machine is broken, you may park only up to the maximum stay and must use the disc.",
      ],
    },
    source: "StVO § 13 Abs. 1 und 3",
    example: {
      regs: [{ kind: "paid", when: [{ days: MO_SA, from: "09:00", to: "20:00", excludeHolidays: true }] }],
      label: { de: "Parkschein Mo–Sa 9–20 h", en: "ticket Mon–Sat 9am–8pm" },
    },
  },
  {
    id: "p-residents", group: "panel", visual: { t: "panel", lines: ["Bewohner mit", "Parkausweis", "Nr. 23 frei"] },
    name: { de: "Bewohner mit Parkausweis", en: "Residents with a permit" },
    meaning: {
      de: "Bewohner mit passendem Parkausweis (Zonennummer) sind freigestellt oder dürfen allein parken. Das hängt vom Wortlaut ab.",
      en: "Residents with the matching permit (zone number) are exempted or may park alone. It depends on the wording.",
    },
    points: {
      de: [
        "„… frei“: Bewohner sind von Parkschein oder Parkscheibe befreit, alle anderen brauchen einen.",
        "„nur Bewohner …“: Die Parkerlaubnis ist auf Bewohner mit Ausweis beschränkt.",
        "Der Parkausweis muss gut lesbar ausgelegt oder angebracht sein.",
        "Trage deine Zonennummer in den Einstellungen ein, dann berücksichtigt die App sie.",
      ],
      en: [
        "“… frei” (exempt): residents are exempt from ticket or disc, everybody else needs one.",
        "“nur Bewohner …” (residents only): the permission is limited to residents with a permit.",
        "The permit must be clearly visible in the vehicle.",
        "Enter your zone number in Settings and the app takes it into account.",
      ],
    },
    source: "StVO Anlage 3, Zeichen 314 / 314.1",
    example: {
      regs: [{ kind: "residents_only", permitZone: "23", when: [{ days: MO_SA, from: "09:00", to: "20:00" }] }],
      label: { de: "„nur Bewohner mit Parkausweis Nr. 23“, Mo–Sa 9–20 h", en: "“residents only, permit no. 23”, Mon–Sat 9am–8pm" },
    },
  },
  {
    id: "p-disabled", group: "panel", visual: { t: "panel", lines: [], icon: "wheelchair" },
    name: { de: "Rollstuhlfahrersinnbild", en: "Wheelchair symbol" },
    meaning: {
      de: "Die Parkerlaubnis ist auf Menschen mit dem entsprechenden Parkausweis beschränkt.",
      en: "The parking permission is limited to people with the corresponding permit.",
    },
    points: {
      de: [
        "Ohne den passenden Ausweis darfst du hier nicht parken.",
        "Trage den Ausweis in den Einstellungen ein, damit die App ihn berücksichtigt.",
      ],
      en: ["Without the matching permit you may not park here.", "Add your permit in Settings so the app takes it into account."],
    },
    source: "StVO Anlage 3, Zeichen 314",
    example: { regs: [{ kind: "disabled_only" }], label: { de: "Behindertenparkplatz", en: "disabled parking bay" } },
  },
  {
    id: "p-ev", group: "panel", visual: { t: "panel", lines: ["Elektro-", "fahrzeuge"], icon: "plug" },
    name: { de: "Elektrofahrzeuge", en: "Electric vehicles" },
    meaning: {
      de: "Das Parken kann auf Elektrofahrzeuge beschränkt sein, oder sie können von Parkschein/-scheibe freigestellt oder zeitlich begrenzt sein.",
      en: "Parking can be restricted to electric vehicles, or they can be exempt from ticket/disc or limited in time.",
    },
    points: {
      de: [
        "Gemeint sind Fahrzeuge im Sinne des Elektromobilitätsgesetzes.",
        "Trage „Elektroauto“ in den Einstellungen ein, damit die App es berücksichtigt.",
      ],
      en: [
        "This refers to vehicles as defined by the German Electromobility Act.",
        "Switch on “Electric car” in Settings so the app takes it into account.",
      ],
    },
    source: "StVO Anlage 3, Zeichen 314 / 314.1; § 13 Abs. 5",
    example: { regs: [{ kind: "ev_charging_only" }], label: { de: "nur für Elektrofahrzeuge", en: "electric vehicles only" } },
  },
  {
    id: "p-carsharing", group: "panel", visual: { t: "panel", lines: ["Carsharing"] },
    name: { de: "Carsharing", en: "Car sharing" },
    meaning: {
      de: "Das Parken kann auf Carsharing-Fahrzeuge mit gut lesbar ausgelegtem Carsharingausweis beschränkt sein.",
      en: "Parking can be restricted to car-sharing vehicles with a clearly visible car-sharing permit.",
    },
    points: {
      de: ["Eine Beschränkung auf bestimmte Unternehmen steht per Firmenbezeichnung auf einem weiteren Zusatzzeichen."],
      en: ["A restriction to specific companies is shown by the company name on a further panel."],
    },
    source: "StVO Anlage 3, Zeichen 314",
    example: { regs: [{ kind: "car_sharing_only" }], label: { de: "nur Carsharing", en: "car sharing only" } },
  },
  {
    id: "p-arrows", group: "panel", visual: { t: "panel", lines: [], icon: "arrows" },
    name: { de: "Pfeile: Anfang und Ende", en: "Arrows: start and end" },
    meaning: {
      de: "Ein waagerechter weißer Pfeil im Schild kann den Anfang der Verbotsstrecke zeigen, ein wegweisender das Ende.",
      en: "A horizontal white arrow in the sign can show the start of the restricted stretch, an outward-pointing one the end.",
    },
    points: {
      de: [
        "Zum Fahrbahnrand weisend: Anfang der Strecke. Von der Fahrbahn wegweisend: Ende.",
        "Bei wiederholten Schildern in der Strecke zeigen die Pfeilspitzen die Richtung.",
      ],
      en: [
        "Pointing towards the carriageway: start of the stretch. Pointing away: end.",
        "With repeated signs along the stretch, the arrowheads show the direction.",
      ],
    },
    source: "StVO Anlage 2, Erläuterung zu Zeichen 283/286",
  },
  {
    id: "p-shoulder", group: "panel", visual: { t: "panel", lines: ["Seitenstreifen"] },
    name: { de: "Seitenstreifen (Zusatz zu 283 und 286)", en: "Hard shoulder (panel for 283 and 286)" },
    meaning: {
      de: "Mit dem Zusatzzeichen gilt das Halteverbot auch auf dem Seitenstreifen oder nur dort.",
      en: "With the panel, the stopping ban also applies on the hard shoulder, or only there.",
    },
    points: {
      de: [
        "Bei 283: Halten ist auch auf dem Seitenstreifen verboten (62.1) oder nur dort (62.2).",
        "Bei 286: Die 3-Minuten-Grenze gilt auch auf dem Seitenstreifen (63.1) oder nur dort (63.2).",
      ],
      en: [
        "With 283: stopping is also banned on the shoulder (62.1) or only there (62.2).",
        "With 286: the 3-minute limit also applies on the shoulder (63.1) or only there (63.2).",
      ],
    },
    source: "StVO Anlage 2, lfd. Nr. 62.1–63.2",
  },
  {
    id: "p-temporary", group: "panel", visual: { t: "panel", lines: ["02.12. 7 h", "bis 03.12. 18 h"] },
    name: { de: "Mobile, vorübergehende Haltverbote", en: "Mobile, temporary stopping bans" },
    meaning: {
      de: "Mobile Schilder, z. B. bei Umzug oder Baustelle, heben Schilder auf, die das Parken erlauben. Meist stehen Datum und Uhrzeit darauf.",
      en: "Mobile signs, e.g. for a move or building work, override signs that allow parking. Usually date and time are shown.",
    },
    points: {
      de: [
        "Ein mobiles Haltverbot mit Zeichen 283 oder 286 geht dem Parken-Schild vor.",
        "Wenn du schon geparkt hast: Schau vor dem Weggehen nach Schildern in der Nähe, die ein Datum nennen.",
        "Die App kann dich vor dem Beginn erinnern („Ich parke hier“ → Erinnerung).",
      ],
      en: [
        "A mobile ban using sign 283 or 286 takes precedence over a parking sign.",
        "If you already parked: look for nearby signs that show a date before walking away.",
        "The app can remind you before it starts (“I'll park here” → reminder).",
      ],
    },
    source: "StVO Anlage 2, Erläuterung zu Zeichen 283/286",
    example: { dynamic: "temporary", label: { de: "283, ab morgen 7 Uhr bis übermorgen 18 Uhr", en: "283, from tomorrow 7am until the day after 6pm" } },
  },

  // ── Markings ─────────────────────────────────────────────────────────────────
  {
    id: "299", group: "marking", code: "299", visual: { t: "zigzag" },
    name: { de: "Grenzmarkierung für Halt- und Parkverbote", en: "Boundary marking for stopping and parking bans" },
    meaning: {
      de: "Die Markierung bezeichnet, verlängert oder verkürzt ein anderswo angeordnetes Halt- oder Parkverbot.",
      en: "The marking designates, extends or shortens a stopping or parking ban ordered elsewhere.",
    },
    points: {
      de: [
        "Auf der markierten Strecke darfst du nicht halten oder parken, je nachdem, welches Verbot sie festlegt.",
        "Sie begrenzt z. B. die Länge eines Taxenstands oder Ladebereichs.",
      ],
      en: [
        "On the marked stretch you may not stop or park, depending on which ban it defines.",
        "It limits, for example, the length of a taxi rank or loading zone.",
      ],
    },
    source: "StVO Anlage 2, Zeichen 299",
  },
  {
    id: "293", group: "marking", code: "293", visual: { t: "zebra" },
    name: { de: "Fußgängerüberweg", en: "Pedestrian crossing" },
    meaning: {
      de: "Auf Fußgängerüberwegen und bis zu 5 m davor darfst du nicht halten.",
      en: "You may not stop on pedestrian crossings or up to 5 m before them.",
    },
    points: { de: ["Das gilt auch ohne zusätzliches Verbotsschild."], en: ["This applies even without an additional ban sign."] },
    source: "StVO Anlage 2, lfd. Nr. 66",
    example: { regs: [{ kind: "no_stopping" }], label: { de: "bis 5 m vor dem Überweg", en: "up to 5 m before the crossing" } },
  },

  // ── Rules without a sign (§ 12 StVO) ─────────────────────────────────────────
  {
    id: "r-3min", group: "rule", visual: { t: "rule", glyph: "3 Min." },
    name: { de: "Parken oder nur Halten? Die 3-Minuten-Regel", en: "Parking or just stopping? The 3-minute rule" },
    meaning: {
      de: "Wer sein Fahrzeug verlässt oder länger als drei Minuten hält, der parkt.",
      en: "Anyone who leaves the vehicle or stops for more than three minutes is parking.",
    },
    points: {
      de: ["Das ist wichtig bei Zeichen 286: kurzes Halten ist dort erlaubt, Parken nicht."],
      en: ["This matters for sign 286: brief stopping is allowed there, parking is not."],
    },
    source: "StVO § 12 Abs. 2",
  },
  {
    id: "r-corner", group: "rule", visual: { t: "rule", glyph: "5 m" },
    name: { de: "Kreuzungen und Einmündungen", en: "Intersections and junctions" },
    meaning: {
      de: "Vor und hinter Kreuzungen und Einmündungen darfst du bis zu je 5 m nicht parken.",
      en: "You may not park up to 5 m before and after intersections and junctions.",
    },
    points: {
      de: [
        "Gemessen wird ab dem Schnittpunkt der Fahrbahnkanten.",
        "Ist rechts neben der Fahrbahn ein Radweg baulich angelegt, gelten vor Kreuzungen und Einmündungen bis zu 8 m.",
      ],
      en: [
        "Measured from the intersection point of the carriageway edges.",
        "Where a physically built cycle track runs on the right, up to 8 m applies before intersections and junctions.",
      ],
    },
    source: "StVO § 12 Abs. 3 Nr. 1",
  },
  {
    id: "r-driveway", group: "rule", visual: { t: "rule", glyph: "§ 12" },
    name: { de: "Einfahrten, Absenkungen, markierte Flächen", en: "Driveways, lowered kerbs, marked bays" },
    meaning: {
      de: "Parken ist unzulässig vor Grundstücksein- und -ausfahrten, vor Bordsteinabsenkungen und wenn es markierte Parkflächen blockiert.",
      en: "Parking is not allowed in front of driveways, in front of lowered kerbs, or if it blocks marked parking bays.",
    },
    points: {
      de: [
        "Auf schmalen Fahrbahnen gilt das für Einfahrten auch gegenüber.",
        "Wo Gehwegparken erlaubt ist, darfst du nicht über Schachtdeckeln und anderen Verschlüssen parken.",
      ],
      en: [
        "On narrow roads this also applies opposite driveways.",
        "Where pavement parking is allowed, do not park over manhole covers and other covers.",
      ],
    },
    source: "StVO § 12 Abs. 3",
  },
  {
    id: "r-nostop", group: "rule", visual: { t: "rule", glyph: "!" },
    name: { de: "Wo Halten ohne Schild unzulässig ist", en: "Where stopping is not allowed without a sign" },
    meaning: {
      de: "Das Halten ist unzulässig an engen und unübersichtlichen Stellen, in scharfen Kurven, auf Ein- und Ausfädelungsstreifen, auf Bahnübergängen und vor und in Feuerwehrzufahrten.",
      en: "Stopping is not allowed at narrow and blind spots, in sharp bends, on merging lanes, on level crossings, and in front of and in fire-service access routes.",
    },
    points: {
      de: ["Feuerwehrzufahrten müssen amtlich gekennzeichnet sein."],
      en: ["Fire-service access routes must be officially marked."],
    },
    source: "StVO § 12 Abs. 1",
  },
  {
    id: "r-heavy", group: "rule", visual: { t: "rule", glyph: "7,5 t" },
    name: { de: "Lkw und Anhänger in Wohngebieten", en: "Heavy vehicles and trailers in residential areas" },
    meaning: {
      de: "Fahrzeuge über 7,5 t und Anhänger über 2 t dürfen in Wohn-, Kur- und Klinikgebieten nachts (22–6 Uhr) sowie an Sonn- und Feiertagen nicht regelmäßig parken.",
      en: "Vehicles over 7.5 t and trailers over 2 t may not regularly park in residential, spa and clinic areas at night (10pm–6am) and on Sundays and public holidays.",
    },
    points: {
      de: [
        "Das gilt innerhalb geschlossener Ortschaften, nicht auf entsprechend gekennzeichneten Parkplätzen.",
        "Anhänger ohne Zugfahrzeug dürfen höchstens zwei Wochen am selben Ort parken.",
      ],
      en: [
        "This applies within built-up areas, not on specially marked parking lots.",
        "Trailers without a towing vehicle may park for at most two weeks.",
      ],
    },
    source: "StVO § 12 Abs. 3a und 3b",
  },
  {
    id: "r-side", group: "rule", visual: { t: "rule", glyph: "→" },
    name: { de: "Rechts parken und platzsparend", en: "Park on the right and compactly" },
    meaning: {
      de: "Zum Parken gehört der rechte Seitenstreifen oder Fahrbahnrand. Parke platzsparend.",
      en: "Park on the right-hand shoulder or edge of the carriageway. Park compactly.",
    },
    points: {
      de: [
        "In Einbahnstraßen und wo Schienen rechts liegen, darfst du links halten und parken.",
        "Im Fahrraum von Schienenfahrzeugen darfst du nicht halten.",
      ],
      en: [
        "In one-way streets and where tram tracks lie on the right, you may stop and park on the left.",
        "You may not stop in the clearance of rail vehicles.",
      ],
    },
    source: "StVO § 12 Abs. 4 und 6",
  },
];
