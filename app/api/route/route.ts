import { apiError } from "@/lib/server/http";
import { clientIp } from "@/lib/server/identity";
import { parseOsrm } from "@/lib/drive/route";

// An OSRM-compatible server on OpenStreetMap data (car profile). Free, fair-use: set ROUTING_URL to your own server for heavy traffic.
const BASE = process.env.ROUTING_URL || "https://routing.openstreetmap.de/routed-car/route/v1/driving";
// walking back to the parked car (the same service's foot profile)
const FOOT = process.env.ROUTING_FOOT_URL || "https://routing.openstreetmap.de/routed-foot/route/v1/driving";
// Berlin and a margin: the map data only covers the city
const BOX = { w: 13.0, e: 13.8, s: 52.3, n: 52.7 };

const hits = new Map<string, number[]>();
function allowed(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length <= 20;
}

function point(v: string | null): [number, number] | null {
  const m = /^(-?\d{1,3}(?:\.\d{1,7})?),(-?\d{1,3}(?:\.\d{1,7})?)$/.exec(v ?? "");
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return lat >= BOX.s && lat <= BOX.n && lng >= BOX.w && lng <= BOX.e ? [lat, lng] : null;
}

/** GET /api/route?from=lat,lng&to=lat,lng[&mode=foot] -> { route: { distanceM, durationS, coords } } */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const from = point(sp.get("from")), to = point(sp.get("to"));
  if (!from || !to) return apiError("bad_request", 400);
  if (!allowed(clientIp(req))) return apiError("rate_limited", 429);
  try {
    const url = `${sp.get("mode") === "foot" ? FOOT : BASE}/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson&steps=${sp.get("mode") === "foot" ? "false" : "true"}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return apiError("server_error", 502);
    const route = parseOsrm(await res.json());
    if (!route) return apiError("not_found", 404);
    return Response.json({ route }, { headers: { "Cache-Control": "private, max-age=30" } });
  } catch {
    return apiError("server_error", 502);
  }
}
