/**
 * Builds the static "parking cells" the app will read, from OpenStreetMap + Berlin's official zone data.
 *   osmium tags-filter + export → data/osm/parking.geojsonseq   (see scripts/osm/fetch.sh)
 *   npx tsx scripts/osm/build.ts
 * Output: public/parking/cells/<geohash6>.json, public/parking/zones.json, public/parking/stats.json and a printed report.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import zlib from "node:zlib";
import { convertBay } from "../../lib/osm/bays";
import { convertLot, convertWay, parseMaxHeight, type LotInfo, type SideInfo } from "../../lib/osm/convert";
import { distanceM, encodePolyline, geohashEncode, pointInMultiPolygon, ringBounds } from "../../lib/osm/geo";
import { DAY_LIST, mergeIntervals, toWindows, type Interval } from "../../lib/osm/hours";
import { distToLine } from "../../lib/osm/query";
import { normZone, parsePrice, parseZoneTimes, windowsToDays } from "../../lib/osm/zones";
import type { Day, Regulation, TimeWindow } from "../../lib/rules/types";

const IN = "data/osm/parking.geojsonseq";
const OUT = "public/parking";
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
type LotRec = { id: string; k: string; t: string; n?: string; c?: number; h?: string; z?: string; g: string; r: Regulation[]; u?: string[]; mh?: number };
type MachRec = { id: string; p: [number, number]; pay?: string[] };
type BayRec = { id: string; k: "d" | "e"; p: [number, number]; c?: number };
type Bay = { rec: LotRec; pts: [number, number][]; info: LotInfo; c: [number, number]; used: boolean };
type Pending = { id: string; info: ReturnType<typeof convertWay>; pts: [number, number][]; official?: Zone };
const centroid = (pts: [number, number][]): [number, number] => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];

const pct = (a: number, b: number) => (b ? `${a} / ${b} = ${((100 * a) / b).toFixed(1)}%` : "n/a");
const top = (m: Map<string, number>, n = 8) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
const inc = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

async function main() {
  const zones = await loadZones();
  const byNo = new Map(zones.map((z) => [z.no, z]));
  console.log(`official zones: ${zones.length}`);
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, "cells"), { recursive: true });

  const pending: Pending[] = [];
  const bays: Bay[] = [];
  const cells = new Map<string, { ways: WayRec[]; lots: LotRec[]; machines: MachRec[]; bays: BayRec[] }>()
  const bayRecs: { rec: BayRec; station: boolean }[] = [];
  // height limits are mostly mapped on the entrance, not on the car park itself
  const garages: { rec: LotRec; pts: [number, number][] }[] = [];
  const heights: { p: [number, number]; mh: number }[] = [];
  const cell = (k: string) => cells.get(k) ?? (cells.set(k, { ways: [], lots: [], machines: [], bays: [] }), cells.get(k)!);

  const st = {
    features: 0, ways: 0, waysSkippedLegacy: 0, waysNoSides: 0, sides: 0, sidesByType: new Map<string, number>(),
    sidesNone: 0, sidesBan: 0, sidesSeparate: 0, baySides: 0, baysLoose: 0, officialOverrides: 0, officialAdded: 0, freeInZone: 0, sidesConflict: 0, sidesWithRules: 0, sidesPaid: 0, paidTimed: 0, paidAlways: 0, sidesWithZoneTag: 0,
    sidesUnsure: 0, unsure: new Map<string, number>(),
    lots: new Map<string, number>(), lotsUnsure: 0, machines: 0, bays: new Map<string, number>(), baysNearStation: 0,
    waysInZone: 0, waysInZoneWithFee: 0, zoneTagMatchesLocation: 0, zoneTagChecked: 0, zoneTagUnknown: 0,
    hoursMatch: 0, hoursMismatch: 0, hoursAlways: 0, mismatchPairs: new Map<string, number>(),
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

    // ── special bays (disabled, EV charging). Closed ways are exported twice (line + area): keep the area only.
    if (p.amenity === "parking" || p.amenity === "parking_space" || p.amenity === "charging_station") {
      const closed = g.type === "LineString" && g.coordinates.length > 3 && g.coordinates[0][0] === g.coordinates.at(-1)[0] && g.coordinates[0][1] === g.coordinates.at(-1)[1];
      const found = closed ? [] : convertBay(p);
      if (found.length) {
        let at: [number, number] | null = null;
        if (g.type === "Point") at = [g.coordinates[1], g.coordinates[0]];
        else if (g.type === "LineString") at = centroid(latlng(g.coordinates));
        else if (g.type === "Polygon") at = centroid(latlng(g.coordinates[0]));
        else if (g.type === "MultiPolygon") at = centroid(latlng(g.coordinates[0][0]));
        if (at) {
          const pos: [number, number] = [Math.round(at[0] * 1e5) / 1e5, Math.round(at[1] * 1e5) / 1e5];
          for (const b of found) bayRecs.push({ rec: { id: found.length > 1 ? `${f.id}${b.kind[0]}` : f.id, k: b.kind === "disabled" ? "d" : "e", p: pos, ...(b.count ? { c: b.count } : {}) }, station: p.amenity === "charging_station" });
        }
      }
    }

    // ── car park entrances: only their height limit matters
    if (p.amenity === "parking_entrance") {
      const mh = parseMaxHeight(p.maxheight);
      if (mh && g.type === "Point") heights.push({ p: [g.coordinates[1], g.coordinates[0]], mh });
      continue;
    }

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
      inc(st.lots, `${info.kind}:${info.type}`);
      if (info.unsure.length) st.lotsUnsure++;
      if (info.kind === "bay") { bays.push({ rec, pts, info, c: centroid(pts), used: false }); continue; }
      const mh = parseMaxHeight(p.maxheight);
      if (mh) rec.mh = mh;
      garages.push({ rec, pts });
      for (const c of cellsOf(pts)) cell(c).lots.push(rec);
      continue;
    }

    // ── streets with parking tags (resolved after the whole file is read, so bays can be matched to them)
    if (p.highway && (g.type === "LineString") && Object.keys(p).some((k) => k.startsWith("parking:"))) {
      st.ways++;
      const info = convertWay(p);
      if (info.legacy) { st.waysSkippedLegacy++; continue; }
      if (!info.sides.length) { st.waysNoSides++; continue; }
      const pts = latlng(g.coordinates);
      const m = mid(pts);
      const official = zones.find((z) => m[1] >= z.bounds[0] && m[1] <= z.bounds[2] && m[0] >= z.bounds[1] && m[0] <= z.bounds[3] && pointInMultiPolygon(m[1], m[0], z.polys));
      pending.push({ id: f.id, info, pts, official });
    }
  }

  // an entrance belongs to the nearest car park within 30 m; with several limits the lowest one counts
  for (const h of heights) {
    let best: LotRec | null = null, dist = 30;
    for (const g of garages) {
      if (Math.abs(g.pts[0][0] - h.p[0]) > 0.006 || Math.abs(g.pts[0][1] - h.p[1]) > 0.009) continue;
      const d = g.pts.length > 1 ? distToLine(h.p[0], h.p[1], g.pts).dist : distanceM(h.p[0], h.p[1], g.pts[0][0], g.pts[0][1]);
      if (d < dist) { dist = d; best = g.rec; }
    }
    if (best) best.mh = Math.min(best.mh ?? 99, h.mh);
  }

  // special bays: an EV bay right next to a charging station is the same place, keep the station only
  const stations = bayRecs.filter((b) => b.station).map((b) => b.rec.p);
  for (const { rec, station } of bayRecs) {
    if (!station && rec.k === "e" && stations.some((s) => Math.abs(s[0] - rec.p[0]) < 0.0002 && Math.abs(s[1] - rec.p[1]) < 0.0003 && distanceM(s[0], s[1], rec.p[0], rec.p[1]) <= 12)) { st.baysNearStation++; continue; }
    inc(st.bays, rec.k === "d" ? "disabled" : "ev");
    cell(geohashEncode(rec.p[0], rec.p[1], PRECISION)).bays.push(rec);
  }

  // ── 1. attach separately mapped bays to the street side they belong to (nearest street within 20 m, side by direction)
  const key = (la: number, ln: number) => `${Math.floor(la * 500)}:${Math.floor(ln * 500)}`;
  const grid = new Map<string, number[]>();
  pending.forEach((w, i) => {
    const seen = new Set<string>();
    for (let j = 0; j < w.pts.length; j++) {
      const a = w.pts[j], b = w.pts[Math.min(j + 1, w.pts.length - 1)];
      const n = Math.max(1, Math.ceil(distanceM(a[0], a[1], b[0], b[1]) / 40));
      for (let t = 0; t < n; t++) {
        const k = key(a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n);
        if (seen.has(k)) continue;
        seen.add(k);
        const l = grid.get(k);
        if (l) l.push(i); else grid.set(k, [i]);
      }
    }
  });
  const attach = new Map<string, Bay[]>();
  for (const bay of bays) {
    let best = { i: -1, dist: 20, side: null as "l" | "r" | null };
    const cand = new Set<number>();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (const i of grid.get(key(bay.c[0] + dy * 0.002, bay.c[1] + dx * 0.002)) ?? []) cand.add(i);
    for (const i of cand) {
      const d = distToLine(bay.c[0], bay.c[1], pending[i].pts);
      if (d.dist < best.dist) best = { i, dist: d.dist, side: d.side };
    }
    if (best.i < 0 || !best.side) continue;
    const sideName = best.side === "l" ? "left" : "right";
    if (pending[best.i].info.sides.find((s) => s.side === sideName)?.type !== "separate") continue;
    const k = `${best.i}:${sideName}`;
    (attach.get(k) ?? attach.set(k, []).get(k)!).push(bay);
    bay.used = true;
  }

  // ── 2. resolve every street: bays, then the official zone data (which wins over OpenStreetMap)
  const PARK = new Set(["lane", "street_side", "on_kerb", "half_on_kerb", "bay", "marked", "unknown"]);
  const BLOCKING = new Set(["no_stopping", "no_parking", "residents_only", "disabled_only", "loading_only"]);
  const sameAll = (a: Record<Day, Interval[]>, b: Record<Day, Interval[]>) => DAY_LIST.every((d) => JSON.stringify(mergeIntervals(a[d])) === JSON.stringify(mergeIntervals(b[d])));
  pending.forEach((w, i) => {
    let hasFee = false;
    const sides = w.info.sides.map((s: SideInfo) => {
      st.sides++;
      let type: string = s.type, regs = s.regs, zone = s.zone, fee = s.fee, src: "official" | "bay" | undefined, conflict = false, xcode: 1 | 2 = 1, ro: TimeWindow[] | undefined, eur: number[] | undefined;
      const unsure = [...s.unsure];

      const bs = attach.get(`${i}:${s.side}`);
      if (s.type === "separate" && bs?.length) {
        const groups = new Map<string, { n: number; b: Bay }>();
        for (const b of bs) { const k = JSON.stringify(b.info.regs); const gr = groups.get(k) ?? { n: 0, b }; gr.n++; groups.set(k, gr); }
        const best = [...groups.values()].sort((x, y) => y.n - x.n)[0].b;
        type = "bay"; src = "bay"; regs = best.info.regs; zone = zone ?? best.info.zone; fee = best.info.fee;
        unsure.push(...best.info.unsure);
        if (groups.size > 1) unsure.push("bays on this side differ");
        st.baySides++;
      }

      const off = w.official;
      const sched = off?.schedule && !off.schedule.unsure.length ? off.schedule : null;
      if (off && sched && PARK.has(type)) {
        const paid = regs.find((r) => r.kind === "paid");
        const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
        const officialWindows: TimeWindow[] = [
          ...toWindows(sched.days, true),
          // "Advents-Sa 9-17 Uhr": longer Saturday hours, only on Saturdays in Advent
          ...(sched.advent ? [{ days: ["sa"], from: hhmm(sched.advent[0]), to: hhmm(sched.advent[1]), excludeHolidays: true, adventOnly: true } as TimeWindow] : []),
        ];
        if (paid) {
          const same = !!paid.when && sameAll(windowsToDays(paid.when as TimeWindow[]), sched.days);
          if (same) st.hoursMatch++;
          else {
            if (!paid.when) st.hoursAlways++; else st.hoursMismatch++;
            inc(st.mismatchPairs, `OSM ${paid.when ? (paid.when as TimeWindow[]).map((x) => `${x.days.join(",")} ${x.from}-${x.to}`).join(" + ") : "always"}  vs official "${off.hours}"`);
            regs = regs.map((r) => (r === paid ? { ...paid, when: officialWindows } : r));
            src = "official"; conflict = true; st.officialOverrides++;
            // x 1: the two sources list different paid hours. r carries the official ones; ro keeps the OpenStreetMap ones so the app can show both (and use the stricter)
            if (paid.when?.length) ro = paid.when as TimeWindow[];
          }
        } else if (fee === "no") { conflict = true; xcode = 2; ro = officialWindows; st.freeInZone++; } // x 2: OSM says free, the official zone says paid at ro
        else if (!regs.some((r) => BLOCKING.has(r.kind))) { regs = [...regs, { kind: "paid", when: officialWindows }]; src = "official"; st.officialAdded++; }
        if (regs.some((r) => r.kind === "paid") || (conflict && xcode === 2)) eur = off.eur;
      }

      st.sidesByType.set(type, (st.sidesByType.get(type) ?? 0) + 1);
      if (type === "none") st.sidesNone++;
      else if (type === "no") st.sidesBan++;
      else if (type === "separate") st.sidesSeparate++;
      else if (regs.length) st.sidesWithRules++;
      const paid = regs.find((r) => r.kind === "paid");
      if (paid) { hasFee = true; st.sidesPaid++; if (paid.when) st.paidTimed++; else st.paidAlways++; }
      if (conflict) st.sidesConflict++;
      if (zone) st.sidesWithZoneTag++;
      if (unsure.length) {
        st.sidesUnsure++;
        for (const u of unsure) inc(st.unsure, u.replace(/\d{1,2}:\d{2}/g, "HH:MM").replace(/=.*@/, "=…@").slice(0, 70));
      }
      const zno = normZone(zone);
      if (zno) {
        if (!byNo.get(zno)) st.zoneTagUnknown++;
        else if (off) { st.zoneTagChecked++; if (off.no === zno) st.zoneTagMatchesLocation++; }
      }
      return { d: s.side[0], t: type, ...(s.orientation ? { o: s.orientation } : {}), ...(zno ? { z: zno } : {}), ...(!zno && off ? { oz: off.no } : {}), r: regs, ...(unsure.length ? { u: unsure } : {}), ...(eur ? { eur } : {}), ...(conflict ? { x: xcode, ...(ro?.length ? { ro } : {}) } : {}), ...(src ? { s: src } : {}) };
    });
    if (w.official) { st.waysInZone++; if (hasFee) st.waysInZoneWithFee++; }
    const rec: WayRec = { id: w.id, ...(w.info.name ? { n: w.info.name } : {}), g: encodePolyline(w.pts), s: sides };
    for (const c of cellsOf(w.pts)) cell(c).ways.push(rec);
  });
  // bays that did not belong to any street side stay available as plain car-park shapes
  for (const b of bays) if (!b.used) { st.baysLoose++; for (const c of cellsOf(b.pts)) cell(c).lots.push(b.rec); }

  // ── write cells and measure them
  const built = new Date().toISOString().slice(0, 10);
  const sizes: { raw: number; gz: number; br: number; name: string }[] = [];
  for (const [name, c] of cells) {
    const json = JSON.stringify({ v: 1, cell: name, ways: c.ways, lots: c.lots, machines: c.machines, ...(c.bays.length ? { bays: c.bays } : {}) });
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
  console.log(`  no space mapped: ${st.sidesNone} | banned (no parking/stopping): ${st.sidesBan} | still only separate: ${st.sidesSeparate} (bays attached from separate areas: ${st.baySides}, loose bays left: ${st.baysLoose}) | with rules: ${st.sidesWithRules} | paid: ${st.sidesPaid} (timed ${st.paidTimed}, always ${st.paidAlways}) | with zone tag: ${st.sidesWithZoneTag}`);
  console.log(`  sides with tags we could NOT read: ${pct(st.sidesUnsure, st.sides)}`);
  for (const [k, n] of top(st.unsure)) console.log(`    ${String(n).padStart(5)}  ${k}`);
  console.log(`car parks / garages / bays: ${JSON.stringify(Object.fromEntries(top(st.lots, 10)))} (unreadable tags: ${st.lotsUnsure})`);
  console.log(`ticket machines: ${st.machines}`);
  const gar = garages.filter((g) => g.rec.k === "garage");
  console.log(`height limits: garages with one ${gar.filter((g) => g.rec.mh).length} / ${gar.length}`);
  console.log(`special bays: ${JSON.stringify(Object.fromEntries(st.bays))} (EV bays dropped because a charging station is within 12 m: ${st.baysNearStation})`);
  console.log("\n── cross-check with Berlin's official parking zones ──");
  console.log(`segments inside an official zone: ${st.waysInZone} (of which OSM says paid: ${st.waysInZoneWithFee})`);
  console.log(`OSM zone number matches the official zone at that location: ${pct(st.zoneTagMatchesLocation, st.zoneTagChecked)} (zone numbers unknown to official list: ${st.zoneTagUnknown})`);
  console.log(`paid hours (all 7 days): OSM = official ${st.hoursMatch} | differ ${st.hoursMismatch} | OSM "always paid" ${st.hoursAlways}`);
  console.log(`  agreement on hours: ${pct(st.hoursMatch, st.hoursMatch + st.hoursMismatch + st.hoursAlways)}`);
  console.log(`  official data applied: hours replaced ${st.officialOverrides}, paid added where OSM had no fee tag ${st.officialAdded}, OSM says free inside a paid zone (flagged) ${st.freeInZone} | sides flagged "check the sign": ${st.sidesConflict}`);
  for (const [k, n] of top(st.mismatchPairs, 6)) console.log(`    ${String(n).padStart(5)}  ${k}`);
  console.log("\n── size of the map-cell files (geohash precision 6, ~1.2 × 0.6 km) ──");
  console.log(`cells: ${cells.size}`);
  for (const k of ["raw", "gz", "br"] as const) console.log(`  ${k === "raw" ? "raw JSON " : k === "gz" ? "gzip     " : "brotli   "} total ${(tot(k) / 1048576).toFixed(1)} MB | median cell ${kb(q(sorted(k), 0.5))} | 95th pct ${kb(q(sorted(k), 0.95))} | largest ${kb(q(sorted(k), 1))}`);
  const need9 = q(sorted("br"), 0.5) * 9;
  console.log(`  a phone loading the 9 cells around you downloads about ${kb(need9)} (brotli, median cells)`);
  fs.writeFileSync(path.join(OUT, "stats.json"), JSON.stringify({ built, cells: cells.size, ways: st.ways, sides: st.sides }));
}
main();
