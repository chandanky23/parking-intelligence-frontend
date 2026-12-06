/**
 * Builds the speed-limit files from OpenStreetMap: public/parking/speed/<geohash5>.json (a list of {g, v, c?}).
 *   osmium tags-filter + export → data/osm/speed.geojsonseq   (see scripts/osm/fetch.sh)
 *   npx tsx scripts/osm/speed.ts
 * Must run AFTER build.ts (which clears public/parking). Only roads cars use; only what is tagged is kept.
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { encodePolyline, geohashEncode } from "../../lib/osm/geo";
import { convertSpeed, type SpeedRec } from "../../lib/osm/speed";

const IN = "data/osm/speed.geojsonseq";
const OUT = "public/parking/speed";
const PRECISION = 5;
const DRIVEABLE = new Set(["motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary", "secondary_link", "tertiary", "tertiary_link", "unclassified", "residential", "living_street", "service"]);

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const cells = new Map<string, SpeedRec[]>();
  let read = 0, kept = 0, timed = 0;
  const rl = readline.createInterface({ input: fs.createReadStream(IN), crlfDelay: Infinity });
  for await (const raw of rl) {
    const line = raw.replace(/^\u001e/, "").trim();
    if (!line) continue;
    read++;
    const f = JSON.parse(line) as { geometry: { type: string; coordinates: [number, number][] }; properties: Record<string, string> };
    if (f.geometry.type !== "LineString" || !DRIVEABLE.has(f.properties.highway)) continue;
    const s = convertSpeed(f.properties);
    if (!s) continue;
    const pts = f.geometry.coordinates.map(([x, y]) => [y, x] as [number, number]);
    if (pts.length < 2) continue;
    const rec: SpeedRec = { g: encodePolyline(pts), ...s };
    const hashes = new Set(pts.map(([la, ln]) => geohashEncode(la, ln, PRECISION)));
    for (const h of hashes) (cells.get(h) ?? (cells.set(h, []), cells.get(h)!)).push(rec);
    kept++;
    if (s.c) timed++;
  }
  let bytes = 0;
  for (const [h, list] of cells) {
    const json = JSON.stringify({ v: 1, cell: h, ways: list });
    bytes += json.length;
    fs.writeFileSync(path.join(OUT, `${h}.json`), json);
  }
  fs.writeFileSync(path.join(OUT, "stats.json"), JSON.stringify({ cells: cells.size, ways: kept, timed }));
  console.log(`speed limits: ${read} features read, ${kept} roads kept (${timed} with timed limits), ${cells.size} cells, ${(bytes / 1048576).toFixed(1)} MB raw`);
}
main();
