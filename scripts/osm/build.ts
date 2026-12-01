/**
 * Builds the static "parking cells" the app will read, from OpenStreetMap + Berlin's official zone data.
 *   osmium tags-filter + export → data/osm/parking.geojsonseq   (see scripts/osm/fetch.sh)
 *   npx tsx scripts/osm/build.ts
 * Output: data/out/cells/<geohash6>.json, data/out/zones.json, data/out/stats.json and a printed report.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import zlib from "node:zlib";
import { convertLot, convertWay, type LotInfo, type SideInfo } from "../../lib/osm/convert";
import { encodePolyline, geohashEncode, pointInMultiPolygon, ringBounds } from "../../lib/osm/geo";
import { normZone, parsePrice, parseZoneTimes, sameMonSat, windowsToDays } from "../../lib/osm/zones";
import type { Regulation, TimeWindow } from "../../lib/rules/types";

const IN = "data/osm/parking.geojsonseq";
const OUT = "data/out";
const ZONES_CACHE = "data/osm/zones.json";
const WFS = "https://gdi.berlin.de/services/wfs/parkraumbewirtschaftung?service=WFS&version=2.0.0&request=GetFeature&typeNames=parkraumbewirtschaftung:parkzonen&outputFormat=application/json&srsName=EPSG:4326";
const PRECISION = 6;

interface Zone { no: string; district: string; hours: string; eur: number[]; since?: string; schedule: ReturnType<typeof parseZoneTimes>; polys: number[][][][]; bounds: [number, number, number, number] }

async function loadZones(): Promise<Zone[]> {
  if (!fs.existsSync(ZONES_CACHE)) {
    const res = await fetch(WFS);
    if (!res.ok) throw new Error(`zones download failed: ${res.status}`);
    fs.writeFileSync(ZONES_CACHE, await res.text());
  }
  const d = JSON.parse(fs.readFileSync(ZONES_CACHE, "utf8"));
  return d.features.map((f: { properties: Record<string, string>; geometry: { coordinates: number[][][][] } }) => ({
    no: normZone(f.properties.parkzone), district: f.properties.bezirk, hours: f.properties.zeiten ?? "",
    eur: parsePrice(f.properties.gebuehr), since: f.properties.zonenstart,
    schedule: parseZoneTimes(f.properties.zeiten ?? ""), polys: f.geometry.coordinates, bounds: ringBounds(f.geometry.coordinates),
  }));
}

const latlng = (c: number[][]): [number, number][] => c.map(([x, y]) => [y, x]);
const mid = <T,>(a: T[]) => a[Math.floor(a.length / 2)];
function cellsOf(points: [number, number][]): Set<string> {
  const s = new Set<string>();
  for (const [la, ln] of points) s.add(geohashEncode(la, ln, PRECISION));
  return s;
}

type WayRec = { id: string; n?: string; g: string; s: Record<string, unknown>[] };
type LotRec = { id: string; k: string; t: string; n?: string; c?: number; h?: string; z?: string; g: string; r: Regulation[]; u?: string[] };
type MachRec = { id: string; p: [number, number]; pay?: string[] };

const pct = (a: number, b: number) => (b ? `${a} / ${b} = ${((100 * a) / b).toFixed(1)}%` : "n/a");
const top = (m: Map<string, number>, n = 8) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
const inc = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

async function main() {
  const zones = await loadZones();
  const byNo = new Map(zones.map((z) => [z.no, z]));
  console.log(`official zones: ${zones.length}`);
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, "cells"), { recursive: true });

  const cells = new Map<string, { ways: WayRec[]; lots: LotRec[]; machines: MachRec[] }>();
  const cell = (k: string) => cells.get(k) ?? (cells.set(k, { ways: [], lots: [], machines: [] }), cells.get(k)!);

  const st = {
    features: 0, ways: 0, waysSkippedLegacy: 0, waysNoSides: 0, sides: 0, sidesByType: new Map<string, number>(),
    sidesNoParking: 0, sidesSeparate: 0, sidesWithRules: 0, sidesPaid: 0, paidTimed: 0, paidAlways: 0, sidesWithZoneTag: 0,
    sidesUnsure: 0, unsure: new Map<string, number>(),
    lots: new Map<string, number>(), lotsUnsure: 0, machines: 0,
    waysInZone: 0, waysInZoneWithFee: 0, zoneTagMatchesLocation: 0, zoneTagChecked: 0, zoneTagUnknown: 0,
    hoursMatch: 0, hoursMismatch: 0, hoursAlways: 0, hoursNoOfficial: 0, hoursUnparsedOfficial: 0, mismatchPairs: new Map<string, number>(),
  };

  const rl = readline.createInterface({ input: fs.createReadStream(IN), crlfDelay: Infinity });
  for await (const raw of rl) {
    const line = raw.replace(/^\u001e/, "").trim();
    if (!line) continue;
    st.features++;
    // GeoJSON coordinates have a different depth per geometry type
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const f = JSON.parse(line) as { id: string; geometry: { type: string; coordinates: any }; properties: Record<string, string> };
    const p = f.properties, g = f.geometry;

    // ── ticket machines
    if (p.vending === "parking_tickets" && g.type === "Point") {
      const [x, y] = g.coordinates as number[];
      const pay = Object.entries(p).filter(([k, v]) => k.startsWith("payment:") && v === "yes").map(([k]) => k.slice(8));
      cell(geohashEncode(y, x, PRECISION)).machines.push({ id: f.id, p: [Math.round(y * 1e5) / 1e5, Math.round(x * 1e5) / 1e5], ...(pay.length ? { pay } : {}) });
      st.machines++;
      continue;
    }

    // ── car parks, garages and street bays mapped as areas
    if (p.amenity === "parking") {
      const info: LotInfo = convertLot(p);
      let pts: [number, number][] = [];
      if (g.type === "Polygon") pts = latlng(g.coordinates[0]);
      else if (g.type === "Point") pts = [[g.coordinates[1], g.coordinates[0]]];
      else if (g.type === "LineString") pts = latlng(g.coordinates);
      else if (g.type === "MultiPolygon") pts = latlng(g.coordinates[0][0]);
      if (!pts.length) continue;
      const rec: LotRec = { id: f.id, k: info.kind, t: info.type, ...(info.name ? { n: info.name } : {}), ...(info.capacity ? { c: info.capacity } : {}), ...(info.hours ? { h: info.hours } : {}), ...(info.zone ? { z: normZone(info.zone) } : {}), g: encodePolyline(pts), r: info.regs, ...(info.unsure.length ? { u: info.unsure } : {}) };
      for (const c of cellsOf(pts)) cell(c).lots.push(rec);
      inc(st.lots, `${info.kind}:${info.type}`);
      if (info.unsure.length) st.lotsUnsure++;
      continue;
    }

    // ── streets with parking tags
    if (p.highway && (g.type === "LineString") && Object.keys(p).some((k) => k.startsWith("parking:"))) {
      st.ways++;
      const info = convertWay(p);
      if (info.legacy) { st.waysSkippedLegacy++; continue; }
      if (!info.sides.length) { st.waysNoSides++; continue; }
      const pts = latlng(g.coordinates);
      const m = mid(pts);
      const official = zones.find((z) => m[1] >= z.bounds[0] && m[1] <= z.bounds[2] && m[0] >= z.bounds[1] && m[0] <= z.bounds[3] && pointInMultiPolygon(m[1], m[0], z.polys));
      let hasFee = false;
      const sides = info.sides.map((s: SideInfo) => {
        st.sides++;
        inc(st.sidesByType, s.type);
        if (s.type === "no") st.sidesNoParking++;
        else if (s.type === "separate") st.sidesSeparate++;
        else if (s.regs.length) st.sidesWithRules++;
        const paid = s.regs.find((r) => r.kind === "paid");
        if (paid) {
          hasFee = true;
          st.sidesPaid++;
          if (paid.when) st.paidTimed++; else st.paidAlways++;
        }
        if (s.zone) st.sidesWithZoneTag++;
        if (s.unsure.length) {
          st.sidesUnsure++;
          for (const u of s.unsure) inc(st.unsure, u.replace(/\d{1,2}:\d{2}/g, "HH:MM").replace(/=.*@/, "=…@").slice(0, 70));
        }
        // cross-check with the official zone
        const zno = normZone(s.zone);
        if (zno) {
          const oz = byNo.get(zno);
          if (!oz) st.zoneTagUnknown++;
          else if (official) { st.zoneTagChecked++; if (official.no === zno) st.zoneTagMatchesLocation++; }
          if (paid && oz) {
            if (!oz.schedule) st.hoursUnparsedOfficial++;
            else if (!paid.when) { st.hoursAlways++; }
            else if (sameMonSat(windowsToDays(paid.when as TimeWindow[]), oz.schedule.days)) st.hoursMatch++;
            else { st.hoursMismatch++; inc(st.mismatchPairs, `OSM ${(paid.when as TimeWindow[]).map((w) => `${w.days.length > 5 ? "Mo-Sa" : w.days.join(",")} ${w.from}-${w.to}`).join(" + ")}  vs official "${oz.hours}"`); }
          } else if (paid && !oz) st.hoursNoOfficial++;
        }
        return { d: s.side[0], t: s.type, ...(s.orientation ? { o: s.orientation } : {}), ...(zno ? { z: zno } : {}), ...(!zno && official ? { oz: official.no } : {}), r: s.regs, ...(s.unsure.length ? { u: s.unsure } : {}) };
      });
      if (official) { st.waysInZone++; if (hasFee) st.waysInZoneWithFee++; }
      const rec: WayRec = { id: f.id, ...(info.name ? { n: info.name } : {}), g: encodePolyline(pts), s: sides };
      for (const c of cellsOf(pts)) cell(c).ways.push(rec);
    }
  }

  // ── write cells and measure them
  const built = new Date().toISOString().slice(0, 10);
  const sizes: { raw: number; gz: number; br: number; name: string }[] = [];
  for (const [name, c] of cells) {
    const json = JSON.stringify({ v: 1, cell: name, built, ways: c.ways, lots: c.lots, machines: c.machines });
    fs.writeFileSync(path.join(OUT, "cells", `${name}.json`), json);
    const buf = Buffer.from(json);
    sizes.push({ name, raw: buf.length, gz: zlib.gzipSync(buf, { level: 9 }).length, br: zlib.brotliCompressSync(buf).length });
  }
  fs.writeFileSync(path.join(OUT, "zones.json"), JSON.stringify(zones.map((z) => ({ no: z.no, district: z.district, hours: z.hours, eur: z.eur, since: z.since, windows: z.schedule ? Object.fromEntries(Object.entries(z.schedule.days).filter(([, v]) => v.length)) : null }))));

  const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;
  const sorted = (k: "raw" | "gz" | "br") => sizes.map((s) => s[k]).sort((a, b) => a - b);
  const q = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
  const tot = (k: "raw" | "gz" | "br") => sizes.reduce((s, x) => s + x[k], 0);

  console.log("\n════════ BUILD REPORT ════════");
  console.log(`source features read: ${st.features}`);
  console.log(`street segments with parking tags: ${st.ways} (legacy tagging skipped: ${st.waysSkippedLegacy}, no readable side: ${st.waysNoSides})`);
  console.log(`street sides: ${st.sides} → by type ${JSON.stringify(Object.fromEntries(top(st.sidesByType, 7)))}`);
  console.log(`  no parking: ${st.sidesNoParking} | mapped separately: ${st.sidesSeparate} | with rules: ${st.sidesWithRules} | paid: ${st.sidesPaid} (timed ${st.paidTimed}, always ${st.paidAlways}) | with zone tag: ${st.sidesWithZoneTag}`);
  console.log(`  sides with tags we could NOT read: ${pct(st.sidesUnsure, st.sides)}`);
  for (const [k, n] of top(st.unsure)) console.log(`    ${String(n).padStart(5)}  ${k}`);
  console.log(`car parks / garages / bays: ${JSON.stringify(Object.fromEntries(top(st.lots, 10)))} (unreadable tags: ${st.lotsUnsure})`);
  console.log(`ticket machines: ${st.machines}`);
  console.log("\n── cross-check with Berlin's official parking zones ──");
  console.log(`segments inside an official zone: ${st.waysInZone} (of which OSM says paid: ${st.waysInZoneWithFee})`);
  console.log(`OSM zone number matches the official zone at that location: ${pct(st.zoneTagMatchesLocation, st.zoneTagChecked)} (zone numbers unknown to official list: ${st.zoneTagUnknown})`);
  console.log(`paid hours: OSM = official ${st.hoursMatch} | differ ${st.hoursMismatch} | OSM "always paid" ${st.hoursAlways} | official hours unreadable ${st.hoursUnparsedOfficial}`);
  console.log(`  agreement on hours (where both known): ${pct(st.hoursMatch, st.hoursMatch + st.hoursMismatch)}`);
  for (const [k, n] of top(st.mismatchPairs, 6)) console.log(`    ${String(n).padStart(5)}  ${k}`);
  console.log("\n── size of the map-cell files (geohash precision 6, ~1.2 × 0.6 km) ──");
  console.log(`cells: ${cells.size}`);
  for (const k of ["raw", "gz", "br"] as const) console.log(`  ${k === "raw" ? "raw JSON " : k === "gz" ? "gzip     " : "brotli   "} total ${(tot(k) / 1048576).toFixed(1)} MB | median cell ${kb(q(sorted(k), 0.5))} | 95th pct ${kb(q(sorted(k), 0.95))} | largest ${kb(q(sorted(k), 1))}`);
  const need9 = q(sorted("br"), 0.5) * 9;
  console.log(`  a phone loading the 9 cells around you downloads about ${kb(need9)} (brotli, median cells)`);
  fs.writeFileSync(path.join(OUT, "stats.json"), JSON.stringify({ built, cells: cells.size, ways: st.ways, sides: st.sides }));
}
main();
