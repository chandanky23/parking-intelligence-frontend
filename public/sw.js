/* Driver Intelligence service worker — push notifications, and a small cache for the parking map
 * (street data cells and map tiles you have already looked at), so the map keeps working in a car park with no signal.
 * iOS requires every push to show a notification, so the push handler ALWAYS calls showNotification. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      // drop caches of older versions
      for (const k of await caches.keys()) if (k.startsWith("di-map-") && k !== CELLS && k !== TILES) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);

// ── offline cache for the parking map (GET only; never /api, never anything with personal data)
const CELLS = "di-map-cells-v1"; // our street data: refreshed in the background, so it may be a day old when offline
const TILES = "di-map-tiles-v1"; // base map style, tiles, fonts: they rarely change
const MAX_CELLS = 600;
const MAX_TILES = 900;

async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]); // oldest first
}

/** Answer from the cache at once and refresh it in the background (data that changes now and then). */
async function staleWhileRevalidate(event, name, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(event.request);
  const fresh = fetch(event.request)
    .then((res) => {
      if (res.ok) {
        cache.put(event.request, res.clone()).then(() => trim(name, max)).catch(() => {});
      }
      return res;
    })
    .catch(() => null);
  if (hit) { event.waitUntil(fresh); return hit; }
  return (await fresh) || Response.error();
}

/** Answer from the cache; only go to the network when we do not have it yet. */
async function cacheFirst(event, name, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(event.request);
  if (hit) return hit;
  const res = await fetch(event.request);
  if (res.ok) {
    cache.put(event.request, res.clone()).then(() => trim(name, max)).catch(() => {});
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && (url.pathname.startsWith("/parking/cells/") || url.pathname === "/parking/zones.json")) {
    event.respondWith(staleWhileRevalidate(event, CELLS, MAX_CELLS));
  } else if (url.hostname === "tiles.openfreemap.org") {
    event.respondWith(cacheFirst(event, TILES, MAX_TILES).catch(() => Response.error()));
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Parken", {
      body: data.body || "",
      icon: "/icon",
      tag: data.tag || "parken",
      data: { url: data.url || "/" },
      requireInteraction: true,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of windows) {
        if ("focus" in w) {
          await w.focus();
          if ("navigate" in w) return w.navigate(target).catch(() => self.clients.openWindow(target));
          return;
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});
