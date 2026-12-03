"use client";
import { useEffect } from "react";
import { applyTheme, readPref } from "@/lib/client/theme";

/** Keeps the theme in step with the phone while the choice is "system", and fixes the address-bar colour. */
export function ThemeSync() {
  useEffect(() => {
    applyTheme();
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => { if (readPref() === "system") applyTheme("system"); };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return null;
}
