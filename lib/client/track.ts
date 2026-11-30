"use client";
import type { EventName, EventProps } from "@/lib/analytics/events";
import { consentStore } from "./store";

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
const VERSION = "0.2.0";

/** Fire-and-forget analytics. The server enforces the allow-list and consent rules again. */
export function track<N extends EventName>(name: N, props: EventProps<N>, geohash?: string) {
  if (typeof window === "undefined") return;
  const c = consentStore.read();
  const consent = { analytics: !!c?.analytics, location: !!c?.location, ai: !!c?.ai };
  const body = JSON.stringify({
    name,
    props,
    consent,
    appVersion: VERSION,
    geohash: consent.location ? geohash : undefined,
  });
  const url = `${BASE}/api/events`;
  if (navigator.sendBeacon?.(url, new Blob([body], { type: "application/json" }))) return;
  fetch(url, { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
}
