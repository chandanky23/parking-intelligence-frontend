/** Small geo helpers (no dependencies): geohash cells, Google polyline encoding, point-in-polygon. */
const B32 = "0123456789bcdefghjkmnpqrstuvwxyz";

export function geohashEncode(lat: number, lng: number, precision = 6): string {
  const latR = [-90, 90], lngR = [-180, 180];
  let hash = "", bit = 0, ch = 0, even = true;
  while (hash.length < precision) {
    const r = even ? lngR : latR;
    const v = even ? lng : lat;
    const mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch |= 1 << (4 - bit); r[0] = mid; } else r[1] = mid;
    even = !even;
    if (++bit === 5) { hash += B32[ch]; bit = 0; ch = 0; }
  }
  return hash;
}

/** Centre of a geohash cell. */
export function geohashCenter(hash: string): [number, number] {
  const latR = [-90, 90], lngR = [-180, 180];
  let even = true;
  for (const c of hash) {
    const idx = B32.indexOf(c);
    for (let b = 4; b >= 0; b--) {
      const r = even ? lngR : latR;
      const mid = (r[0] + r[1]) / 2;
      if ((idx >> b) & 1) r[0] = mid; else r[1] = mid;
      even = !even;
    }
  }
  return [(latR[0] + latR[1]) / 2, (lngR[0] + lngR[1]) / 2];
}

/** The 8 neighbouring cells + the cell itself, found by stepping from the cell centre. */
export function geohashNeighbours(hash: string): string[] {
  const [lat, lng] = geohashCenter(hash);
  // cell size for this precision
  const bitsLat = Math.floor((hash.length * 5) / 2), bitsLng = Math.ceil((hash.length * 5) / 2);
  const dLat = 180 / 2 ** bitsLat, dLng = 360 / 2 ** bitsLng;
  const out = new Set<string>();
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) out.add(geohashEncode(lat + a * dLat, lng + b * dLng, hash.length));
  return [...out];
}

/** Google polyline algorithm on [lat, lng] pairs, 5 decimals (~1 m). */
export function encodePolyline(points: [number, number][]): string {
  let out = "", pLat = 0, pLng = 0;
  const enc = (n: number) => {
    let v = n < 0 ? ~(n << 1) : n << 1;
    let s = "";
    while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; }
    return s + String.fromCharCode(v + 63);
  };
  for (const [lat, lng] of points) {
    const la = Math.round(lat * 1e5), ln = Math.round(lng * 1e5);
    out += enc(la - pLat) + enc(ln - pLng);
    pLat = la; pLng = ln;
  }
  return out;
}

export function decodePolyline(s: string): [number, number][] {
  const pts: [number, number][] = [];
  let i = 0, lat = 0, lng = 0;
  const next = () => {
    let shift = 0, result = 0, b: number;
    do { b = s.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (i < s.length) { lat += next(); lng += next(); pts.push([lat / 1e5, lng / 1e5]); }
  return pts;
}

type Ring = number[][]; // [lng, lat]
export function pointInRing(lng: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** GeoJSON MultiPolygon coordinates: polygons → rings (first = outer, others = holes). */
export function pointInMultiPolygon(lng: number, lat: number, mp: number[][][][]): boolean {
  for (const poly of mp) {
    if (!pointInRing(lng, lat, poly[0])) continue;
    if (poly.slice(1).some((hole) => pointInRing(lng, lat, hole))) continue;
    return true;
  }
  return false;
}

export function ringBounds(mp: number[][][][]): [number, number, number, number] {
  let w = 180, s = 90, e = -180, n = -90;
  for (const poly of mp) for (const [x, y] of poly[0]) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [w, s, e, n];
}

/** Distance in metres (equirectangular, fine for city scale). */
export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const k = 111_320;
  const dx = (bLng - aLng) * k * Math.cos(((aLat + bLat) / 2) * (Math.PI / 180));
  const dy = (bLat - aLat) * k;
  return Math.hypot(dx, dy);
}
