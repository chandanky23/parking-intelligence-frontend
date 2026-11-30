/* Driver Intelligence service worker — push notifications only (no offline caching yet).
 * iOS requires every push to show a notification, so the push handler ALWAYS calls showNotification. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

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
