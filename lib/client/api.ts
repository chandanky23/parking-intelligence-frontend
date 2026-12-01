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
