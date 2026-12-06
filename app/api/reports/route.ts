import { REPORT, summarizeReports, usualAtHour } from "@/lib/reports";
import { adminClient, currentUserId } from "@/lib/supabase/server";
import { apiError } from "@/lib/server/http";
import { clientIp, dailyVisitorHash } from "@/lib/server/identity";
import { localParts } from "@/lib/rules/time";

const PLACE = /^[a-z0-9_-]{1,24}$/;
const PER_HOUR = 20;

// first line of defence per instance; the database count below is the one that holds across instances
const hits = new Map<string, number[]>();
function allowed(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length <= PER_HOUR;
}

/** One thing a driver chose to share about a street. */
export async function POST(req: Request) {
  const parsed = REPORT.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiError("bad_request", 400);
  if (!allowed(clientIp(req))) return apiError("rate_limited", 429);
  const r = parsed.data;

  const sb = adminClient();
  if (!sb) {
    if (process.env.NODE_ENV === "development") console.log("[report]", r);
    return new Response(null, { status: 204 });
  }
  const visitor = dailyVisitorHash(req);
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await sb.from("park_reports").select("id", { count: "exact", head: true }).eq("visitor_day_hash", visitor).gte("created_at", hourAgo);
  if ((count ?? 0) >= PER_HOUR) return apiError("rate_limited", 429);

  const p = localParts(new Date());
  const { error } = await sb.from("park_reports").insert({
    user_id: await currentUserId(),
    visitor_day_hash: visitor,
    place: r.place, side: r.side, tag: r.tag,
    hour_berlin: Math.floor(p.minutes / 60),
  });
  // the same device saying the same thing about the same street again is simply ignored
  if (error && error.code !== "23505") {
    console.error("report insert failed", error.message);
    return apiError("server_error", 502);
  }
  return new Response(null, { status: 204 });
}

/**
 * What other drivers reported: ?place=<id> for one street (with "usually easy/hard at this hour"),
 * or ?places=<id>,<id>,… (up to 6) for the streets ahead while driving. Only what has enough different devices.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const ids = (q.get("places") ?? q.get("place") ?? "").split(",").filter(Boolean).slice(0, 6);
  if (!ids.length || !ids.every((i) => PLACE.test(i))) return apiError("bad_request", 400);
  const sb = adminClient();
  const empty = { counts: null, usual: null, byPlace: {} };
  if (!sb) return Response.json(empty);
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const { data, error } = await sb.from("park_reports").select("place, tag, visitor_day_hash, created_at, hour_berlin").in("place", ids).gte("created_at", since).limit(2000);
  if (error || !data) return Response.json(empty);
  const byPlace: Record<string, ReturnType<typeof summarizeReports>> = {};
  for (const id of ids) {
    const rows = data.filter((d) => d.place === id);
    const c = summarizeReports(rows);
    if (c) byPlace[id] = c;
  }
  const hour = Math.floor(localParts(new Date()).minutes / 60);
  const body = { counts: byPlace[ids[0]] ?? null, usual: ids.length === 1 ? usualAtHour(data, hour) : null, byPlace };
  // live reports must stay fresh: a short cache only
  return Response.json(body, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } });
}
