import { OUTCOME, summarize } from "@/lib/outcomes";
import { adminClient, currentUserId } from "@/lib/supabase/server";
import { apiError } from "@/lib/server/http";
import { clientIp, dailyVisitorHash } from "@/lib/server/identity";
import { localParts } from "@/lib/rules/time";

// small per-instance limit: a few answers an hour per device is plenty
const hits = new Map<string, number[]>();
function allowed(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length <= 12;
}

/** A driver's answer to "did you get a spot?" */
export async function POST(req: Request) {
  const parsed = OUTCOME.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  if (!allowed(clientIp(req))) return apiError("rate_limited", 429);
  const o = parsed.data;

  const sb = adminClient();
  if (!sb) {
    if (process.env.NODE_ENV === "development") console.log("[outcome]", o);
    return new Response(null, { status: 204 });
  }
  const p = localParts(new Date());
  const { error } = await sb.from("park_outcomes").insert({
    user_id: await currentUserId(),
    visitor_day_hash: dailyVisitorHash(req),
    place: o.place, side: o.side, found: o.found, via: o.via, waited_s: o.waitedS,
    spots_seen: o.spotsSeen ?? null, reason: o.reason ?? null, kind: o.kind ?? null, note: o.note || null,
    hour_berlin: Math.floor(p.minutes / 60),
  });
  if (error) {
    console.error("outcome insert failed", error.message);
    return apiError("server_error", 502);
  }
  return new Response(null, { status: 204 });
}

/** What others found on this street in the last 60 days (only when there are enough answers). */
export async function GET(req: Request) {
  const place = new URL(req.url).searchParams.get("place") ?? "";
  if (!/^[a-z0-9_-]{1,24}$/.test(place)) return apiError("bad_request", 400);
  const sb = adminClient();
  const none = Response.json({ stats: null });
  if (!sb) return none;
  const since = new Date(Date.now() - 60 * 86_400_000).toISOString();
  const { data, error } = await sb.from("park_outcomes").select("found").eq("place", place).eq("via", "prompt").gte("created_at", since).limit(500);
  if (error || !data) return none;
  return Response.json({ stats: summarize(data) }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } });
}
