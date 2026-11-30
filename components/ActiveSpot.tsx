"use client";
import Link from "next/link";
import { spotStore } from "@/lib/client/store";
import { fmt, smartTime, type Locale } from "@/lib/i18n/config";
import { Icon } from "./Icon";

/** Shows the currently parked car on Home, if any. */
export function ActiveSpot({ lang, title, until }: { lang: Locale; title: string; until: string }) {
  const spot = spotStore.use();
  if (!spot) return null;
  const q = new URLSearchParams({ lat: String(spot.lat), lng: String(spot.lng), t: spot.parkedAt });
  if (spot.leaveBy) q.set("u", spot.leaveBy);
  return (
    <Link href={`/${lang}/spot?${q}`} className="card row" style={{ textDecoration: "none", gap: 12 }}>
      <span className="btn--icon btn" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
        <Icon.Pin size={18} />
      </span>
      <span className="grow">
        <span className="h3">{title}</span>
        <br />
        <span className="small">{spot.leaveBy ? fmt(until, { time: smartTime(lang, spot.leaveBy) }) : "—"}</span>
      </span>
      <Icon.Back size={16} />
    </Link>
  );
}
