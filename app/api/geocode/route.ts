import { apiError } from "@/lib/server/http";
import { clientIp } from "@/lib/server/identity";
import { parsePhoton } from "@/lib/server/geocode";

// Berlin and a little around it; results outside the city are dropped anyway
const URL_BASE = "https://photon.komoot.io/api/";
const BBOX = "13.08,52.33,13.77,52.68";

// small per-instance limit (typing sends a few requests; this only stops hammering)
const hits = new Map<string, number[]>();
function allowed(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length <= 30;
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 3 || q.length > 80) return apiError("bad_request", 400);
  if (!allowed(clientIp(req))) return apiError("rate_limited", 429);
  try {
    const res = await fetch(`${URL_BASE}?${new URLSearchParams({ q, limit: "10", lang: "de", bbox: BBOX })}`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return apiError("server_error", 502);
    return Response.json(
      { results: parsePhoton(await res.json()) },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
    );
  } catch {
    return apiError("server_error", 502);
  }
}
