export const LOCALES = ["de", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "de";
export const LOCALE_COOKIE = "di_lang";

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

/** Replace {name} placeholders. */
export function fmt(s: string, vars: Record<string, string | number> = {}): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

export function timeFmt(locale: Locale, iso: string, withDay = false): string {
  const d = new Date(iso);
  const opts: Intl.DateTimeFormatOptions = { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" };
  if (withDay) Object.assign(opts, { weekday: "short", day: "numeric", month: "short" });
  return d.toLocaleString(locale === "de" ? "de-DE" : "en-GB", opts);
}

/** "18:00" today, "Mo., 7. Dez., 07:00" otherwise. */
export function smartTime(locale: Locale, iso: string, now = new Date()): string {
  const sameDay = new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }) ===
    now.toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
  return timeFmt(locale, iso, !sameDay);
}

export function formatDuration(locale: Locale, minutes: number): string {
  const de = locale === "de";
  if (minutes % 60 === 0) return de ? `${minutes / 60} Std.` : `${minutes / 60} h`;
  if (minutes > 60) {
    const h = Math.floor(minutes / 60), m = minutes % 60;
    return de ? `${h} Std. ${m} Min.` : `${h} h ${m} min`;
  }
  return de ? `${minutes} Min.` : `${minutes} min`;
}
