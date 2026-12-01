/** Try the street answers on real Berlin places, reading only the small cell files around each point. */
import fs from "node:fs";
import { geohashEncode, geohashNeighbours, distanceM, decodePolyline } from "../../lib/osm/geo";
import { answerSides, nearestMachines, nearestWays, type CellData } from "../../lib/osm/query";
import { berlinToDate } from "../../lib/rules/time";

const zones = JSON.parse(fs.readFileSync("public/parking/zones.json", "utf8")) as { no: string; hours: string; eur: number[]; district: string }[];
const zoneBy = new Map(zones.map((z) => [z.no, z]));
const load = (lat: number, lng: number) => {
  const cells: CellData[] = [], names: string[] = [];
  for (const c of geohashNeighbours(geohashEncode(lat, lng, 6))) {
    const f = `public/parking/cells/${c}.json`;
    if (fs.existsSync(f)) { cells.push(JSON.parse(fs.readFileSync(f, "utf8"))); names.push(c); }
  }
  return { cells, bytes: names.reduce((s, n) => s + fs.statSync(`public/parking/cells/${n}.json`).size, 0), n: names.length };
};

const places: [string, number, number][] = [
  ["Kreuzberg, Oranienplatz area", 52.5018, 13.4106],
  ["Mitte, near Gendarmenmarkt", 52.5136, 13.3925],
  ["Prenzlauer Berg, Kastanienallee", 52.5395, 13.4062],
  ["Spandau (outer district), old town", 52.5389, 13.2005],
];
const times: [string, Date][] = [["Tue 12:00", berlinToDate("2026-12-01", "12:00")], ["Tue 23:00", berlinToDate("2026-12-01", "23:00")], ["Sun 12:00", berlinToDate("2026-12-06", "12:00")]];
const label = (a: ReturnType<typeof answerSides>[number]) => {
  const v = a.verdict;
  if (a.noSpaceMapped) return "no street parking mapped";
  if (!v) return "see separately mapped bays";
  const s = v.status === "allowed" ? (a.assumedFree ? "free (no rule mapped)" : "FREE now") : v.status === "allowed_conditions" ? "PAID now" : v.status === "residents_only" ? "residents only" : v.status === "not_allowed" ? "NO parking" : "unclear";
  return s + (v.canParkNow && v.nextChange ? ` → changes ${v.nextChange.at.slice(11, 16)}Z` : "");
};

for (const [name, lat, lng] of places) {
  const { cells, bytes, n } = load(lat, lng);
  console.log(`\n══ ${name}  (${n} cell files, ${(bytes / 1024).toFixed(0)} KB raw)`);
  const near = nearestWays(cells, lat, lng, 60).filter((w) => w.way.n).slice(0, 2);
  if (!near.length) { console.log("   no mapped street within 60 m"); continue; }
  for (const w of near) {
    const zno = w.way.s.find((s) => s.z ?? s.oz);
    const z = zno ? zoneBy.get(zno.z ?? zno.oz!) : undefined;
    console.log(`   ${w.way.n} (${w.distM.toFixed(0)} m away)${z ? `  zone ${z.no}, official: ${z.hours}, ${z.eur.join("/")} €/h` : ""}`);
    for (const [tn, t] of times) {
      const sides = answerSides(w.way, t).map((a) => `${a.side === "l" ? "left" : "right"}: ${label(a)}`).join("  |  ");
      console.log(`     ${tn}  ${sides}`);
    }
  }
  const m = nearestMachines(cells, lat, lng, 1)[0];
  const garages = cells.flatMap((c) => c.lots).filter((l) => l.k === "garage").map((l) => ({ l, d: distanceM(lat, lng, decodePolyline(l.g)[0][0], decodePolyline(l.g)[0][1]) })).filter((x) => x.d < 500).sort((a, b) => a.d - b.d);
  console.log(`   nearest ticket machine: ${m ? `${m.distM.toFixed(0)} m` : "none in these cells"} | garages within 500 m: ${garages.length}${garages[0] ? ` (nearest ${garages[0].d.toFixed(0)} m${garages[0].l.n ? `, ${garages[0].l.n}` : ""}${garages[0].l.c ? `, ${garages[0].l.c} spaces` : ""})` : ""}`);
}
