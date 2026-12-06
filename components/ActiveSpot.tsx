"use client";
import Link from "next/link";
import { spotStore } from "@/lib/client/store";
import { fmt, smartTime, type Locale } from "@/lib/i18n/config";
import { WALK } from "@/lib/content/walk";
import { Icon } from "./Icon";

/** Shows the currently parked car on Home, if any. */
export function ActiveSpot({ lang, title, until }: { lang: Locale; title: string; until: string }) {
  const spot = spotStore.use();
  if (!spot) return null;
  const q = new URLSearchParams({ lat: String(spot.lat), lng: String(spot.lng), t: spot.parkedAt });
  if (spot.leaveBy) q.set("u", spot.leaveBy);
  return (
    <Link href={`/${lang}/spot?${q}`} className="action action--car">
      <span className="action-ic action-ic--car" aria-hidden>P</span>
      <span className="grow">
        <b>{title}</b>
        <small>{spot.leaveBy ? fmt(until, { time: smartTime(lang, spot.leaveBy) }) : fmt(WALK[lang].since, { time: smartTime(lang, spot.parkedAt) })}</small>
        <span className="action-go">{WALK[lang].find}</span>
      </span>
      <Icon.Chevron size={18} />
    </Link>
  );
}
