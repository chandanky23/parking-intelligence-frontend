"use client";
import { useLayoutEffect } from "react";
import { applyTheme, readPref } from "@/lib/client/theme";

/**
 * Keeps the theme in step with the phone while the choice is "system", and fixes the address-bar colour.
 * Also puts the theme back after a language switch: React re-creates <html> then and drops data-theme.
 * A layout effect, so that happens before the browser paints (no light flash).
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    applyTheme();
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => { if (readPref() === "system") applyTheme("system"); };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return null;
}
