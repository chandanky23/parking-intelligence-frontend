import { after } from "next/server";
import { z } from "zod";
import { readSign, ReadError } from "@/lib/ai/read-sign";
import { evaluate } from "@/lib/rules/evaluate";
import { guard } from "@/lib/server/limits";
import { currentUserId, userClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/server/http";
import { sanitizeReading } from "@/lib/signs/verified";
import { logAiCalls } from "@/lib/server/ai-log";

export const maxDuration = 45;

const MAX_BYTES = 2.5 * 1024 * 1024;

const body = z.object({
  image: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
  lang: z.enum(["de", "en"]).default("de"),
  geohash: z.string().regex(/^[0-9b-hjkmnp-z]{1,7}$/).optional(),
});

export async function POST(req: Request) {
  const started = Date.now();
  let input: z.infer<typeof body>;
  try {
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) return apiError("invalid_image", 400);
    input = parsed.data;
  } catch {
    return apiError("invalid_image", 400);
  }

  const [meta, base64] = input.image.split(",", 2);
  if ((base64.length * 3) / 4 > MAX_BYTES) return apiError("too_large", 413);
  const mimeType = meta.slice(5, meta.indexOf(";"));

  const userId = await currentUserId();
  const limit = await guard(req, userId);
  if (!limit.ok) {
    return apiError(limit.block === "capacity" ? "capacity" : limit.block === "ip_minute" ? "too_fast" : "rate_limited", 429);
  }
  const remaining = limit.remaining;

  let reading, model: string;
  try {
    const read = await readSign(base64, mimeType, input.lang);
    reading = sanitizeReading(read.reading);
    model = read.model;
    after(() => logAiCalls(read.calls));
  } catch (err) {
    if (err instanceof ReadError) {
      console.error("scan read failed", err.code, err.message);
      after(() => logAiCalls(err.calls));
      return apiError(err.code, err.code === "ai_bad_output" ? 502 : 503);
    }
    throw err;
  }

  // Store the anonymous (non-personalised) verdict for statistics; personal evaluation happens on the device.
  const verdict = evaluate(reading, new Date());
  const latencyMs = Date.now() - started;
  let id: string = crypto.randomUUID();

  if (userId) {
    const sb = await userClient();
    const { data, error } = await sb!
      .from("scans")
      .insert({
        user_id: userId,
        kind: reading.kind,
        reading,
        status: verdict.status,
        sign_codes: reading.signs.map((s) => s.code).filter(Boolean),
        confidence: reading.confidence,
        geohash: input.geohash,
        model,
        latency_ms: latencyMs,
      })
      .select("id")
      .single();
    if (error) console.error("scan insert failed", error.message);
    else id = data.id;
  }

  return Response.json(
    { id, reading, remaining, latencyMs },
    { headers: { "X-RateLimit-Remaining": String(remaining) } },
  );
}
