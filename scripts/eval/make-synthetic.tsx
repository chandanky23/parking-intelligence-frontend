/**
 * Builds a labelled test set of sign images: 18 sign situations × 3 image qualities.
 *   npm run eval:make        → eval/synthetic/*.jpg + eval/synthetic/cases.json
 * The signs are our schematic drawings placed on a pole in a simple street scene, then degraded like phone photos
 * (tilt, blur, darkness, low resolution, JPEG compression). It measures how well the AI reads sign TEXT and
 * panel logic, plus robustness to image quality. Real photos (eval/real) measure the rest.
 */
import { renderToStaticMarkup } from "react-dom/server";
import sharp, { type Sharp } from "sharp";
import fs from "node:fs";
import path from "node:path";
import { SignGraphic } from "../../components/SignGraphic";
import type { Visual } from "../../lib/signs/catalog";
import type { EvalCase, Expected } from "../../lib/eval/compare";
import type { Day } from "../../lib/rules/types";

const OUT = path.resolve("eval/synthetic");
const MO_FR: Day[] = ["mo", "tu", "we", "th", "fr"];
const MO_SA: Day[] = ["mo", "tu", "we", "th", "fr", "sa"];

const P = (lines: string[], icon?: "disc" | "wheelchair" | "plug" | "arrows"): Visual => ({ t: "panel", lines, icon });

interface Base { id: string; parts: Visual[]; expect: Expected; custom?: "speed30" | "tree" }
const BASES: Base[] = [
  { id: "283", parts: [{ t: "no-stopping" }], expect: { kind: "parking_sign", regulations: [{ kind: "no_stopping" }] } },
  { id: "286", parts: [{ t: "no-parking" }], expect: { kind: "parking_sign", regulations: [{ kind: "no_parking" }] } },
  { id: "286-mofr", parts: [{ t: "no-parking" }, P(["Mo–Fr", "7–19 h"])], expect: { kind: "parking_sign", regulations: [{ kind: "no_parking", when: [{ days: MO_FR, from: "07:00", to: "19:00" }] }] } },
  { id: "286-werktags", parts: [{ t: "no-parking" }, P(["werktags", "8–18 h"])], expect: { kind: "parking_sign", regulations: [{ kind: "no_parking", when: [{ days: MO_SA, from: "08:00", to: "18:00", excludeHolidays: true }] }] } },
  { id: "314", parts: [{ t: "parking" }], expect: { kind: "parking_sign", regulations: [{ kind: "parking_allowed" }] } },
  { id: "314-disc2h", parts: [{ t: "parking" }, P(["2 Std."], "disc")], expect: { kind: "parking_sign", regulations: [{ kind: "parking_disc", maxStayMinutes: 120 }] } },
  { id: "314-ticket", parts: [{ t: "parking" }, P(["mit Parkschein", "Mo–Sa 9–20 h"])], expect: { kind: "parking_sign", regulations: [{ kind: "paid", when: [{ days: MO_SA, from: "09:00", to: "20:00" }] }] } },
  { id: "314-ticket-res23", parts: [{ t: "parking" }, P(["mit Parkschein", "Mo–Sa 9–20 h"]), P(["Bewohner mit", "Parkausweis", "Nr. 23 frei"])], expect: { kind: "parking_sign", regulations: [{ kind: "paid", when: [{ days: MO_SA, from: "09:00", to: "20:00" }], exemptions: ["residents"], permitZone: "23" }] } },
  { id: "314-res7-only", parts: [{ t: "parking" }, P(["nur Bewohner", "mit Parkausweis", "Nr. 7"])], expect: { kind: "parking_sign", regulations: [{ kind: "residents_only", permitZone: "7" }] } },
  { id: "314-disabled", parts: [{ t: "parking" }, P([], "wheelchair")], expect: { kind: "parking_sign", regulations: [{ kind: "disabled_only" }] } },
  { id: "314-ev", parts: [{ t: "parking" }, P(["Elektro-", "fahrzeuge"], "plug")], expect: { kind: "parking_sign", regulations: [{ kind: "ev_charging_only" }] } },
  { id: "314-carsharing", parts: [{ t: "parking" }, P(["Carsharing"])], expect: { kind: "parking_sign", regulations: [{ kind: "car_sharing_only" }] } },
  { id: "283-temporary", parts: [{ t: "no-stopping" }, P(["02.12. 7 h", "bis 03.12. 18 h"])], expect: { kind: "parking_sign", regulations: [{ kind: "no_stopping", validFrom: "2026-12-02T07:00", validTo: "2026-12-03T18:00" }], ignore: ["when"] } },
  { id: "290-zone-res23", parts: [{ t: "zone-no-parking" }, P(["Bewohner mit", "Parkausweis", "Nr. 23 frei"])], expect: { kind: "parking_sign", regulations: [{ kind: "no_parking", exemptions: ["residents"], permitZone: "23" }] } },
  { id: "224-busstop", parts: [{ t: "bus-stop" }], expect: { kind: "parking_sign", regulations: [{ kind: "no_parking" }] } },
  { id: "229-taxi", parts: [{ t: "badge", text: "TAXI" }], expect: { kind: "parking_sign", regulations: [{ kind: "taxi_only" }] } },
  { id: "speed30", parts: [], custom: "speed30", expect: { kind: "other_traffic_sign", regulations: [] } },
  { id: "no-sign", parts: [], custom: "tree", expect: { kind: "not_a_sign", regulations: [] } },
];

const W = 480, H = 640;

function inner(v: Visual, size: number): { svg: string; w: number; h: number } {
  const markup = renderToStaticMarkup(<SignGraphic visual={v} size={size} />);
  const wide = v.t === "panel";
  return { svg: markup, w: wide ? size * 1.5 : size, h: wide ? size * 0.8 : size };
}

function sceneSvg(b: Base): string {
  const out: string[] = [];
  out.push(`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9db6cf"/><stop offset="1" stop-color="#d9d4c9"/></linearGradient></defs>`);
  out.push(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);
  out.push(`<rect x="0" y="200" width="${W}" height="330" fill="#b8a99a"/>`);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) out.push(`<rect x="${28 + c * 76}" y="${222 + r * 70}" width="40" height="50" fill="#5d6f80" opacity="0.8"/>`);
  out.push(`<rect x="0" y="520" width="${W}" height="120" fill="#6e6e6b"/><rect x="0" y="515" width="${W}" height="8" fill="#9a9a96"/>`);

  if (b.custom === "tree") {
    out.push(`<rect x="225" y="330" width="26" height="190" fill="#5a4630"/><circle cx="238" cy="290" r="95" fill="#3f6b3a"/><circle cx="190" cy="330" r="60" fill="#4a7a43"/>`);
    out.push(`<rect x="60" y="470" width="150" height="55" rx="18" fill="#b33a3a"/><circle cx="95" cy="528" r="17" fill="#222"/><circle cx="175" cy="528" r="17" fill="#222"/>`);
    return out.join("");
  }
  out.push(`<rect x="236" y="50" width="10" height="475" fill="#8b9097"/>`);
  if (b.custom === "speed30") {
    out.push(`<circle cx="241" cy="150" r="86" fill="#fff"/><circle cx="241" cy="150" r="78" fill="#c8281c"/><circle cx="241" cy="150" r="58" fill="#fff"/>`);
    out.push(`<text x="241" y="178" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="84" fill="#111">30</text>`);
    return out.join("");
  }
  let y = 50;
  b.parts.forEach((p, i) => {
    const size = i === 0 ? 150 : 150;
    const { svg, w, h } = inner(p, size);
    out.push(`<g transform="translate(${241 - w / 2} ${y})">${svg}</g>`);
    y += h + 10;
  });
  return out.join("");
}

type Variant = { id: "clean" | "tilt" | "harsh"; run: (img: Sharp) => Sharp };
const VARIANTS: Variant[] = [
  { id: "clean", run: (s) => s.resize(720, 960).jpeg({ quality: 92 }) },
  { id: "tilt", run: (s) => s.resize(720, 960).rotate(9, { background: "#8a8f94" }).modulate({ brightness: 0.9 }).jpeg({ quality: 80 }) },
  { id: "harsh", run: (s) => s.resize(720, 960).rotate(-6, { background: "#555a5e" }).blur(2.6).modulate({ brightness: 0.5, saturation: 0.7 }).linear(1.1, -8).resize(360).jpeg({ quality: 35 }) },
];

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const cases: EvalCase[] = [];
  for (const b of BASES) {
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${sceneSvg(b)}</svg>`);
    for (const v of VARIANTS) {
      const file = `${b.id}.${v.id}.jpg`;
      await v.run(sharp(svg, { density: 144 })).toFile(path.join(OUT, file));
      cases.push({ id: `${b.id}.${v.id}`, file, expect: b.expect, tags: [b.id, v.id] });
    }
  }
  fs.writeFileSync(path.join(OUT, "cases.json"), JSON.stringify(cases, null, 2));
  console.log(`wrote ${cases.length} images + cases.json to ${path.relative(process.cwd(), OUT)}`);
}
main();
