"use client";

export type IosBrowser = "safari" | "chrome" | "firefox" | "edge" | "inapp" | "other";
export interface Platform {
  ios: boolean;
  /** Running as an installed Home Screen web app. */
  standalone: boolean;
  browser: IosBrowser;
}

/** Which iOS browser is this, and is the app installed? (iOS only offers push to installed web apps.) */
export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  let browser: IosBrowser = "other";
  if (/LinkedInApp|FBAN|FBAV|Instagram|Twitter|MicroMessenger|Line\/|GSA\//.test(ua)) browser = "inapp";
  else if (/CriOS/.test(ua)) browser = "chrome";
  else if (/FxiOS/.test(ua)) browser = "firefox";
  else if (/EdgiOS/.test(ua)) browser = "edge";
  else if (/Safari/.test(ua)) browser = "safari";
  return { ios, standalone, browser };
}
