"use client";
import type { SignReading } from "@/lib/rules/types";
import type { Locale } from "@/lib/i18n/config";

/** Empty on the web (same origin). Set to the deployed URL inside the Capacitor shell later. */
const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export type ScanErrorCode =
  | "invalid_image" | "too_large" | "rate_limited" | "too_fast" | "capacity" | "ai_unavailable" | "ai_busy" | "ai_bad_output" | "server_error" | "network";

export class ScanError extends Error {
  constructor(public code: ScanErrorCode) {
    super(code);
  }
}

export interface ScanResponse {
  id: string;
  reading: SignReading;
  remaining: number;
  latencyMs: number;
}

export async function scanSign(image: string, lang: Locale, geohash?: string): Promise<ScanResponse> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api/scan`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ image, lang, geohash }),
    });
  } catch {
    throw new ScanError("network");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ScanError((json?.error?.code as ScanErrorCode) ?? "server_error");
  return json as ScanResponse;
}

export async function fetchScan(id: string): Promise<{ id: string; reading: SignReading; createdAt: string } | null> {
  const res = await fetch(`${BASE}/api/scans/${id}`, { credentials: "include" }).catch(() => null);
  return res?.ok ? res.json() : null;
}

export function sendFeedback(id: string, value: "correct" | "wrong") {
  return fetch(`${BASE}/api/scans/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ value }),
  }).catch(() => null);
}

export function saveMe(body: object) {
  return fetch(`${BASE}/api/me`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  }).catch(() => null);
}

export interface ReminderItem {
  kind: "parking_expiry" | "rule_change" | "temp_no_parking";
  fireAt: string;
  title: string;
  body: string;
  url: string;
}

export async function createReminders(spotId: string, lang: Locale, items: ReminderItem[]): Promise<boolean> {
  const res = await fetch(`${BASE}/api/reminders`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ spotId, lang, items }),
  }).catch(() => null);
  return !!res?.ok;
}

export function cancelReminders(spotId: string) {
  return fetch(`${BASE}/api/reminders?spotId=${encodeURIComponent(spotId)}`, {
    method: "DELETE",
    credentials: "include",
  }).catch(() => null);
}

/** Share what the driver chose to share about a street (street id and side only). Fire and forget: a failure changes nothing for them. */
export function sendReports(place: string, side: "l" | "r" | null, tags: string[]) {
  return Promise.all(tags.map((tag) => fetch(`${BASE}/api/reports`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ place, side, tag }),
  }).catch(() => null)));
}

/** What other drivers reported on up to 6 streets (only what has enough different devices). */
export async function fetchReports(places: string[], signal?: AbortSignal): Promise<Record<string, import("@/lib/reports").ReportCounts>> {
  try {
    const r = await fetch(`${BASE}/api/reports?places=${places.slice(0, 6).map(encodeURIComponent).join(",")}`, { signal });
    if (!r.ok) return {};
    return ((await r.json()) as { byPlace?: Record<string, import("@/lib/reports").ReportCounts> }).byPlace ?? {};
  } catch { return {}; }
}
