/** Address search via Photon (OpenStreetMap data, komoot, Germany). We call it from our server so the visitor's IP never reaches them. */
export interface Place { title: string; sub: string; lat: number; lng: number; street?: string; number?: string; postcode?: string }

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: { osm_key?: string; name?: string; street?: string; housenumber?: string; postcode?: string; city?: string; district?: string; locality?: string; state?: string };
}

/** Keep Berlin results only, give each a short title and a one-line subtitle, drop duplicates. */
export function parsePhoton(json: unknown, max = 5): Place[] {
  const feats = (json as { features?: PhotonFeature[] } | null)?.features ?? [];
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const f of feats) {
    const p = f.properties, c = f.geometry?.coordinates;
    if (!p || !c || (p.city !== "Berlin" && p.state !== "Berlin") || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) continue;
    const street = [p.street, p.housenumber].filter(Boolean).join(" ");
    const title = p.name ?? (street || null);
    if (!title) continue;
    const area = [p.district ?? p.locality, [p.postcode, p.city ?? "Berlin"].filter(Boolean).join(" ")].filter(Boolean).join(", ");
    const sub = [p.name && street ? street : null, area].filter(Boolean).join(", ");
    const key = `${title}|${sub}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const road = p.street ?? (p.osm_key === "highway" ? p.name : undefined);
    out.push({ title, sub, lat: c[1], lng: c[0], ...(road ? { street: road } : {}), ...(p.housenumber ? { number: p.housenumber } : {}), ...(p.postcode ? { postcode: p.postcode } : {}) });
    if (out.length >= max) break;
  }
  return out;
}
