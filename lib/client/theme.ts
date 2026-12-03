/** Light / dark / follow the phone. The choice lives in localStorage; <html data-theme> always holds the resolved "light" or "dark". */
import { safeLocal } from "./safe-storage";

export type ThemePref = "system" | "light" | "dark";
export const THEME_KEY = "di.theme";
export const THEME_COLOR = { light: "#F2EFE8", dark: "#0f0e0c" } as const;

export const isThemePref = (v: unknown): v is ThemePref => v === "system" || v === "light" || v === "dark";

export function resolveTheme(pref: ThemePref, systemDark: boolean): "light" | "dark" {
  return pref === "system" ? (systemDark ? "dark" : "light") : pref;
}

export function readPref(): ThemePref {
  const v = safeLocal.getItem(THEME_KEY);
  return isThemePref(v) ? v : "system";
}

const systemDark = () => typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;

export function applyTheme(pref: ThemePref = readPref()): "light" | "dark" {
  const theme = resolveTheme(pref, systemDark());
  document.documentElement.dataset.theme = theme;
  // iOS only re-reads the address-bar colour when the tag is replaced, not when its content changes
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  const meta = document.createElement("meta");
  meta.name = "theme-color";
  meta.content = THEME_COLOR[theme];
  document.head.appendChild(meta);
  return theme;
}

export const THEME_EVENT = "di-theme";
export const subscribePref = (cb: () => void) => { window.addEventListener(THEME_EVENT, cb); return () => window.removeEventListener(THEME_EVENT, cb); };

export function setPref(pref: ThemePref): "light" | "dark" {
  safeLocal.setItem(THEME_KEY, pref);
  window.dispatchEvent(new Event(THEME_EVENT));
  return applyTheme(pref);
}

export const isDarkNow = () => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark";

/** Runs in <head> before the first paint so a dark phone never flashes white. Keep it in sync with resolveTheme. */
export const THEME_BOOT = `try{var p=localStorage.getItem("${THEME_KEY}");var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";var m=document.createElement("meta");m.name="theme-color";m.content=d?"${THEME_COLOR.dark}":"${THEME_COLOR.light}";document.head.appendChild(m)}catch(e){}`;
