"use client";

/**
 * Web Push in the browser.
 *  - Android Chrome / desktop Chrome, Edge, Firefox, Safari (macOS 13+): works in a normal tab.
 *  - iPhone/iPad: only for a web app added to the Home Screen (iOS 16.4+); not in a Safari tab.
 */
const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export type PushSupport = "ready" | "ios-install" | "denied" | "unsupported";

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function detectPush(): PushSupport {
  if (typeof window === "undefined" || !VAPID) return "unsupported";
  if (isIOS() && !isStandalone()) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ready";
}

function keyToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Ask permission (must be called from a tap), subscribe this device, and register it on the server. */
export async function enablePush(): Promise<"ok" | "denied" | "error"> {
  try {
    if (!VAPID) return "error";
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return "denied";
    // The very first registration in a fresh browser profile can take ~30 s; don't spin forever.
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await Promise.race([
        reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID) }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("push subscribe timeout")), 45_000)),
      ]));
    const json = sub.toJSON();
    const res = await fetch(`${BASE}/api/push/subscribe`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
    });
    return res.ok ? "ok" : "error";
  } catch {
    return "error";
  }
}

/**
 * Keep the server's copy of this device's push subscription fresh. Subscriptions can silently become invalid
 * (e.g. after an iOS update); re-subscribing and re-registering on app open heals that. No-op unless the user
 * already granted notifications, so it never prompts.
 */
export async function refreshPush(): Promise<void> {
  try {
    if (!VAPID || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID) }));
    const json = sub.toJSON();
    await fetch(`${BASE}/api/push/subscribe`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
    });
  } catch {
    // best effort
  }
}
