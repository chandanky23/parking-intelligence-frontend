"use client";
import { useMounted } from "@/lib/client/store";
import type { Locale } from "@/lib/i18n/config";
import { holidayNotice } from "@/lib/content/holiday";
import { localParts } from "@/lib/rules/time";

/** Today's holiday notice (Berlin date). Rendered on the device only, so a cached page never shows yesterday's. */
export function HolidayBanner({ lang }: { lang: Locale }) {
  const mounted = useMounted();
  const text = mounted ? holidayNotice(localParts(new Date()).date, lang) : null;
  return text ? <p className="small zone-note" role="status">{text}</p> : null;
}
