import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { geminiJsonSchema, signReadingSchema } from "./schema";
import { systemPrompt } from "./prompt";
import type { Locale } from "@/lib/i18n/config";
import type { SignReading } from "@/lib/rules/types";
import { localParts } from "@/lib/rules/time";

let client: GoogleGenAI | null = null;
const ai = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));

/** Fast first pass: ~1–2 s. Handles clear signs. */
export const FAST_MODEL = process.env.GEMINI_FAST_MODEL || "gemini-3.5-flash-lite";
/** Stronger second opinion for unclear photos (and fallback if the fast model is down). */
export const STRONG_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
/** Back-compat for health endpoint. */
export const MODEL = FAST_MODEL;

/** One request to Gemini, kept for the usage log (no image, no personal data). */
export interface AiCall {
  model: string;
  stage: "fast" | "strong";
  outcome: "ok" | "quota" | "timeout" | "error" | "bad_output";
  ms: number;
}

export class ReadError extends Error {
  /** Every Gemini call made before this failure, for logging. */
  calls: AiCall[] = [];
  constructor(public code: "ai_unavailable" | "ai_busy" | "ai_bad_output", message: string) {
    super(message);
  }
}

async function callModel(
  model: string,
  stage: AiCall["stage"],
  calls: AiCall[],
  base64: string,
  mimeType: string,
  locale: Locale,
  timeoutMs: number,
): Promise<SignReading> {
  const t0 = Date.now();
  const note = (outcome: AiCall["outcome"]) => calls.push({ model, stage, outcome, ms: Date.now() - t0 });
  let text: string | undefined;
  try {
    const res = await ai().models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [{ inlineData: { mimeType, data: base64 } }, { text: "Read the sign(s) in this photo." }],
        },
      ],
      config: {
        systemInstruction: systemPrompt(locale, localParts(new Date()).date),
        responseMimeType: "application/json",
        responseJsonSchema: geminiJsonSchema,
        temperature: 0,
        // Transcribing a sign needs no long reasoning; keeps latency low and predictable.
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        abortSignal: AbortSignal.timeout(timeoutMs),
      },
    });
    text = res.text;
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 200) : "AI request failed";
    // Google's per-minute quota (free tier: 15 requests/min per model) → tell the user to retry shortly
    const quota = /429|quota|RESOURCE_EXHAUSTED/i.test(message);
    const timeout = !quota && (/abort|timeout|timed out/i.test(message) || (err as Error)?.name === "TimeoutError");
    note(quota ? "quota" : timeout ? "timeout" : "error");
    throw new ReadError(quota ? "ai_busy" : "ai_unavailable", message);
  }

  let json: unknown;
  try {
    json = JSON.parse(text ?? "");
  } catch {
    note("bad_output");
    throw new ReadError("ai_bad_output", "AI returned invalid JSON");
  }
  const parsed = signReadingSchema.safeParse(json);
  if (!parsed.success) {
    note("bad_output");
    throw new ReadError("ai_bad_output", parsed.error.issues[0]?.message ?? "schema mismatch");
  }
  note("ok");
  return parsed.data;
}

/** A reading we'd rather double-check with the stronger model. */
const needsSecondLook = (r: SignReading) =>
  r.confidence !== "high" ||
  r.warnings.length > 0 ||
  (r.kind === "parking_sign" && r.regulations.length === 0);

export interface ReadResult {
  reading: SignReading;
  model: string;
  calls: AiCall[];
}

/**
 * Read a sign photo into structured regulations. `base64` is raw base64 (no data: prefix).
 * Fast model first; escalate to the strong model when unsure; fall back to whichever one works.
 */
export async function readSign(base64: string, mimeType: string, locale: Locale): Promise<ReadResult> {
  if (!process.env.GEMINI_API_KEY) throw new ReadError("ai_unavailable", "GEMINI_API_KEY missing");

  const calls: AiCall[] = [];
  let first: SignReading | null = null;
  let firstError: ReadError | null = null;
  try {
    first = await callModel(FAST_MODEL, "fast", calls, base64, mimeType, locale, 12_000);
  } catch (err) {
    if (!(err instanceof ReadError)) throw err;
    firstError = err;
  }

  if (first && !needsSecondLook(first)) return { reading: first, model: FAST_MODEL, calls };

  // Escalate (or fall back). If the strong model is slow/overloaded, keep the fast result when we have one.
  try {
    const strong = await callModel(STRONG_MODEL, "strong", calls, base64, mimeType, locale, first ? 12_000 : 25_000);
    return { reading: strong, model: STRONG_MODEL, calls };
  } catch (err) {
    if (!(err instanceof ReadError)) throw err;
    if (first) return { reading: first, model: FAST_MODEL, calls };
    const final = firstError ?? err;
    final.calls = calls;
    throw final;
  }
}
