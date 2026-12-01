import "server-only";
import { adminClient } from "@/lib/supabase/server";
import type { AiCall } from "@/lib/ai/read-sign";

/**
 * Record every request we made to Gemini. Answers: how many calls per minute, and when did Google say
 * "quota exceeded" (free tier: 15 requests/min per model)? No image, no user id, no personal data.
 * Always call from `after()` so it never slows the response.
 */
export async function logAiCalls(calls: AiCall[]): Promise<void> {
  if (!calls.length) return;
  for (const c of calls) {
    if (c.outcome === "quota") console.warn(`[gemini] QUOTA HIT model=${c.model} stage=${c.stage} (free tier allows 15 requests/min per model)`);
  }
  const sb = adminClient();
  if (!sb) return;
  const { error } = await sb
    .from("ai_calls")
    .insert(calls.map((c) => ({ model: c.model, stage: c.stage, outcome: c.outcome, latency_ms: c.ms })));
  if (error) console.error("ai_calls insert failed", error.message);
}
