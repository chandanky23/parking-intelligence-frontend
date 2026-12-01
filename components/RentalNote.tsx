"use client";
import type { Locale } from "@/lib/i18n/config";
import { RENTAL } from "@/lib/content/rental";
import { track } from "@/lib/client/track";

/** Collapsed "Rental or car-sharing car?" disclosure, for sides that are not allowed, residents only or paid. */
export function RentalNote({ lang, kind }: { lang: Locale; kind: "ban" | "residents" | "paid" | "result" }) {
  const c = RENTAL[lang];
  return (
    <details className="pay rental" onToggle={(e) => { if (e.currentTarget.open) track("map_why_opened", { kind }); }}>
      <summary>{c.title}</summary>
      <ul className="small">
        {kind !== "paid" && <li>{c.ban}</li>}
        {c.points.map((p) => <li key={p}>{p}</li>)}
      </ul>
      <p className="small pay-src">
        {c.sources.map((s, i) => (
          <span key={s.url}>{i > 0 && " · "}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></span>
        ))}
      </p>
      <p className="small pay-src">{c.honest}</p>
    </details>
  );
}
