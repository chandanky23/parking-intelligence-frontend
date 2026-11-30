/**
 * Accuracy test for the sign scanner: runs every image through the real reading pipeline
 * (fast model → strong model escalation) and scores it against the expected answer.
 *
 *   npm run eval                                   synthetic set (npm run eval:make first)
 *   npm run eval -- --dir eval/real                your own photos (needs eval/real/cases.json)
 *   npm run eval -- --dir eval/real --init         draft cases.json from the model's reading, then CORRECT it by hand
 *   options: --only <tag>  --limit <n>  --concurrency <n>  --lang de|en
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { readSign, ReadError, FAST_MODEL, STRONG_MODEL } from "../../lib/ai/read-sign";
import { sanitizeReading } from "../../lib/signs/verified";
import { scoreReading, type EvalCase, type Score } from "../../lib/eval/compare";
import type { SignReading } from "../../lib/rules/types";

const args = process.argv.slice(2);
const opt = (name: string, def?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : def;
};
const flag = (name: string) => args.includes(`--${name}`);

const DIR = path.resolve(opt("dir", "eval/synthetic")!);
const ONLY = opt("only");
const LIMIT = Number(opt("limit", "0"));
const CONCURRENCY = Number(opt("concurrency", "3"));
const LANG = (opt("lang", "de") as "de" | "en");
/** Requests per minute to the fast model. Google's free tier allows 15/min per model; stay below it. */
const RPM = Number(opt("rpm", "12"));
let nextSlotAt = 0;
async function slot() {
  const now = Date.now();
  const at = Math.max(now, nextSlotAt);
  nextSlotAt = at + 60_000 / RPM;
  if (at > now) await new Promise((r) => setTimeout(r, at - now));
}
const IMG = /\.(jpe?g|png|webp)$/i;

interface Outcome {
  id: string;
  tags: string[];
  model?: string;
  ms?: number;
  reading?: SignReading;
  score?: Score;
  error?: string;
}

/** Same preparation as the app: downscale to 1600px, JPEG 0.82. */
async function prepare(file: string): Promise<{ base64: string; mime: string }> {
  const buf = await sharp(fs.readFileSync(file)).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
  return { base64: buf.toString("base64"), mime: "image/jpeg" };
}

async function read(file: string) {
  const { base64, mime } = await prepare(file);
  for (let attempt = 0; ; attempt++) {
    await slot();
    const t0 = Date.now();
    try {
      const r = await readSign(base64, mime, LANG);
      return { reading: sanitizeReading(r.reading), model: r.model, ms: Date.now() - t0 };
    } catch (e) {
      const quota = e instanceof ReadError && /429|quota|RESOURCE_EXHAUSTED/i.test(e.message);
      if (attempt < 3 && e instanceof ReadError) {
        await new Promise((res) => setTimeout(res, quota ? 35_000 : 2500 * (attempt + 1)));
        continue;
      }
      throw e;
    }
  }
}

async function pool<T, R>(items: T[], n: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

const pct = (a: number, b: number) => (b ? `${a}/${b} = ${((100 * a) / b).toFixed(1)}%` : "n/a");

/** --init: draft an answer key from the model so a human only has to correct it. */
async function init() {
  const casesPath = path.join(DIR, "cases.json");
  const existing: EvalCase[] = fs.existsSync(casesPath) ? JSON.parse(fs.readFileSync(casesPath, "utf8")) : [];
  const known = new Set(existing.map((c) => c.file));
  const files = fs.readdirSync(DIR).filter((f) => IMG.test(f) && !known.has(f));
  console.log(`drafting ${files.length} new case(s) in ${path.relative(process.cwd(), DIR)} ...`);
  const drafted = await pool(files, CONCURRENCY, async (f): Promise<EvalCase | null> => {
    try {
      const r = await read(path.join(DIR, f));
      return {
        id: f.replace(/\.[^.]+$/, ""),
        file: f,
        expect: { kind: r.reading.kind, regulations: r.reading.regulations },
        tags: ["real"],
        note: "DRAFT from the model. Compare with the real sign and CORRECT kind/regulations, then delete this note.",
      };
    } catch (e) {
      console.log(`  ${f}: could not read (${(e as Error).message})`);
      return null;
    }
  });
  const all = [...existing, ...drafted.filter((x): x is EvalCase => !!x)];
  fs.writeFileSync(casesPath, JSON.stringify(all, null, 2));
  console.log(`wrote ${casesPath}\nOpen it, check every "expect" against the real sign, delete the "note" lines, then run: npm run eval -- --dir ${path.relative(process.cwd(), DIR)}`);
}

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY missing (npm run eval loads .env.local)");
    process.exit(1);
  }
  if (flag("init")) return init();

  const casesPath = path.join(DIR, "cases.json");
  if (!fs.existsSync(casesPath)) {
    console.error(`no ${casesPath}. Create it with --init (real photos) or npm run eval:make (synthetic).`);
    process.exit(1);
  }
  let cases: EvalCase[] = JSON.parse(fs.readFileSync(casesPath, "utf8")).filter((c: EvalCase) => !c.note?.startsWith("DRAFT"));
  if (ONLY) cases = cases.filter((c) => c.tags?.includes(ONLY) || c.id.includes(ONLY));
  if (LIMIT) cases = cases.slice(0, LIMIT);
  if (!cases.length) {
    console.error("no cases to run (draft cases are skipped until you delete their note)");
    process.exit(1);
  }
  console.log(`running ${cases.length} case(s), models: fast=${FAST_MODEL}, strong=${STRONG_MODEL}, concurrency ${CONCURRENCY}\n`);

  let done = 0;
  const results: Outcome[] = await pool(cases, CONCURRENCY, async (c): Promise<Outcome> => {
    const o: Outcome = { id: c.id, tags: c.tags ?? [] };
    try {
      const r = await read(path.join(DIR, c.file));
      Object.assign(o, { reading: r.reading, model: r.model, ms: r.ms, score: scoreReading(c.expect, r.reading) });
    } catch (e) {
      o.error = (e as Error).message;
    }
    process.stdout.write(`\r  ${++done}/${cases.length}`);
    return o;
  });
  console.log("\n");

  const ok = results.filter((r) => r.score);
  const errors = results.filter((r) => r.error);
  const correct = ok.filter((r) => r.score!.correct);

  console.log("════════ ACCURACY REPORT ════════");
  console.log(`cases run:               ${results.length}   (read errors: ${errors.length})`);
  console.log(`CORRECT final answer:    ${pct(correct.length, ok.length)}   (parking answer matches at ${ok[0]?.score?.verdictChecks ?? 0} checked moments/profiles)`);
  console.log(`exact rule fields:       ${pct(ok.filter((r) => r.score!.regsExact).length, ok.length)}`);
  console.log(`sign type recognised:    ${pct(ok.filter((r) => r.score!.kindOk).length, ok.length)}`);

  const group = (keyOf: (r: Outcome) => string | undefined, title: string) => {
    const m = new Map<string, [number, number]>();
    for (const r of ok) {
      const k = keyOf(r);
      if (!k) continue;
      const v = m.get(k) ?? [0, 0];
      v[1]++;
      if (r.score!.correct) v[0]++;
      m.set(k, v);
    }
    console.log(`\n${title}`);
    for (const [k, [a, b]] of [...m].sort()) console.log(`  ${k.padEnd(22)} ${pct(a, b)}`);
  };
  group((r) => ["clean", "tilt", "harsh"].find((q) => r.tags.includes(q)), "By image quality (correct answers)");
  group((r) => r.tags.find((t) => !["clean", "tilt", "harsh", "real"].includes(t)), "By sign situation");
  group((r) => r.reading?.confidence, "By the AI's own confidence (does 'high' mean reliable?)");

  const fast = ok.filter((r) => r.model === FAST_MODEL).length;
  const ms = ok.map((r) => r.ms!).sort((a, b) => a - b);
  console.log(`\nspeed: median ${ms[Math.floor(ms.length / 2)] ?? "-"} ms, slowest ${ms[ms.length - 1] ?? "-"} ms`);
  console.log(`model use: ${fast} answered by the fast model, ${ok.length - fast} needed the strong model`);

  const wrong = ok.filter((r) => !r.score!.correct);
  if (wrong.length) {
    console.log(`\n──────── WRONG ANSWERS (${wrong.length}) ────────`);
    for (const r of wrong) {
      const s = r.score!;
      console.log(`${r.id}  [${r.model}, confidence ${r.reading!.confidence}]  kind ok: ${s.kindOk}`);
      for (const m of s.missing) console.log(`   missing: ${m}`);
      for (const x of s.extra) console.log(`   extra:   ${x}`);
      if (r.reading!.warnings.length) console.log(`   AI warnings: ${r.reading!.warnings.join(" | ").slice(0, 160)}`);
    }
  }
  if (errors.length) {
    console.log(`\n──────── READ ERRORS (${errors.length}) ────────`);
    for (const r of errors) console.log(`${r.id}: ${r.error}`);
  }

  const outDir = path.resolve("eval/results");
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${path.basename(DIR)}.json`);
  fs.writeFileSync(file, JSON.stringify({ fast: FAST_MODEL, strong: STRONG_MODEL, correct: correct.length, total: ok.length, results }, null, 2));
  console.log(`\nfull details saved to ${path.relative(process.cwd(), file)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
