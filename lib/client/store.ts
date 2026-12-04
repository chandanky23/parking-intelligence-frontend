"use client";
import { useSyncExternalStore } from "react";
import type { DriverProfile, SignReading } from "@/lib/rules/types";
import { safeLocal, safeSession } from "./safe-storage";

/** Tiny typed localStorage store with cross-component subscriptions. */
export function createStore<T>(key: string, fallback: T) {
  const listeners = new Set<() => void>();
  let cache: { raw: string | null; value: T } | null = null;

  const read = (): T => {
    if (typeof window === "undefined") return fallback;
    const raw = safeLocal.getItem(key);
    if (cache && cache.raw === raw) return cache.value;
    let value = fallback;
    try {
      value = raw ? (JSON.parse(raw) as T) : fallback;
    } catch {}
    cache = { raw, value };
    return value;
  };
  const write = (value: T | null) => {
    if (value === null) safeLocal.removeItem(key);
    else safeLocal.setItem(key, JSON.stringify(value));
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => e.key === key && l();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  };
  const use = (): T => useSyncExternalStore(subscribe, read, () => fallback);
  return { read, write, use };
}

const noop = () => () => {};
/** false during SSR/hydration, true after — avoids hydration mismatches for device-only state. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

export interface Consent {
  v: 1;
  analytics: boolean;
  location: boolean;
  ai: boolean;
  at: string;
}

export interface Spot {
  id: string;
  lat: number;
  lng: number;
  parkedAt: string;
  leaveBy: string | null;
  status: string;
  scanId?: string;
  /** Push reminder scheduled for this spot (device-side copy for the UI). */
  reminder?: { at: string; kind: "parking_expiry" | "rule_change" | "temp_no_parking" };
}

export const profileStore = createStore<DriverProfile>("di.profile", {});
export const consentStore = createStore<Consent | null>("di.consent", null);
export const spotStore = createStore<Spot | null>("di.spot", null);

/** Results are kept per tab so a reload or back-navigation still shows them. */
export interface StoredScan {
  id: string;
  reading: SignReading;
  createdAt: string;
  image?: string; // small preview data URL
  demo?: boolean;
}
export const scanCache = {
  get(id: string): StoredScan | null {
    try {
      const raw = safeSession.getItem(`di.scan.${id}`);
      return raw ? (JSON.parse(raw) as StoredScan) : null;
    } catch {
      return null;
    }
  },
  set(s: StoredScan) {
    try {
      safeSession.setItem(`di.scan.${s.id}`, JSON.stringify(s));
    } catch {
      // quota: retry without preview image
      try {
        safeSession.setItem(`di.scan.${s.id}`, JSON.stringify({ ...s, image: undefined }));
      } catch {}
    }
  },
};

/** In-memory hand-off of a picked file between routes (no serialization needed). */
let pendingFile: Blob | null = null;
export const pending = {
  set: (b: Blob) => void (pendingFile = b),
  peek: () => pendingFile,
  take: () => {
    const b = pendingFile;
    pendingFile = null;
    return b;
  },
};
