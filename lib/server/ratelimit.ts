import "server-only";
import { adminClient } from "@/lib/supabase/server";
import { localParts } from "@/lib/rules/time";

const LIMIT_ANON = Number(process.env.DAILY_SCAN_LIMIT || 20);

// Fallback for local dev without Supabase (per server instance).
const memory = new Map<string, number>();

/** Atomically consume one scan. Returns remaining scans, or -1 when over the limit. */
export async function consumeScan(key: string, limit = LIMIT_ANON): Promise<number> {
  const day = localParts(new Date()).date;
  const sb = adminClient();
  if (sb) {
    const { data, error } = await sb.rpc("consume_scan", { p_key: key, p_day: day, p_limit: limit });
    if (!error && typeof data === "number") return data;
    console.error("rate limit rpc failed", error?.message);
    // fall through to memory so an outage doesn't block users
  }
  const k = `${day}:${key}`;
  const used = (memory.get(k) ?? 0) + 1;
  memory.set(k, used);
  if (memory.size > 10_000) memory.clear();
  return used > limit ? -1 : limit - used;
}
