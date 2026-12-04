"use client";
import { useEffect, useState } from "react";
import { fmt, type Locale } from "@/lib/i18n/config";
import { PLACES } from "@/lib/content/places";
import { placesStore } from "@/lib/client/places";
import { track } from "@/lib/client/track";
import { cellsAround, loadCell } from "@/lib/osm/cells";
import { placeAlert, zoneAt, type PlaceAlert } from "@/lib/osm/places";
import type { ZoneRow } from "@/lib/osm/zonenew";
import { localParts } from "@/lib/rules/time";
import { Icon } from "./Icon";

/** The saved places on the home page, with a notice when parking management there changed. */
export function SavedPlaces({ lang }: { lang: Locale }) {
  const places = placesStore.use();
  const c = PLACES[lang];
  const [alerts, setAlerts] = useState<Record<string, PlaceAlert>>({});

  useEffect(() => {
    if (!places.length) return;
    let off = false;
    (async () => {
      const zones = (await fetch("/parking/zones.json").then((r) => (r.ok ? r.json() : []))) as ZoneRow[];
      const today = localParts(new Date()).date;
      const found: Record<string, PlaceAlert> = {};
      for (const p of places) {
        const cells = (await Promise.all(cellsAround(p.lat, p.lng).map(loadCell))).filter((x) => x !== null);
        const a = placeAlert(p, zoneAt(cells, p.lat, p.lng), zones, today);
        if (a) found[p.id] = a;
      }
      if (off) return;
      setAlerts(found);
      for (const a of Object.values(found)) track("place_alert_shown", { kind: a.kind === "soon" ? "soon" : "now" });
    })().catch(() => {}); // offline or data unavailable: no notice, the places stay listed
    return () => { off = true; };
  }, [places]);

  if (!places.length) return null;
  const date = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <section className="card stack" style={{ gap: 8 }}>
      <span className="eyebrow">{c.title}</span>
      {places.map((p) => {
        const a = alerts[p.id];
        return (
          <div key={p.id} className="stack" style={{ gap: 6 }}>
            <div className="row" style={{ gap: 8 }}>
              <Icon.Pin size={14} />
              <span className="grow small" style={{ fontWeight: 600 }}>{p.label}</span>
              <button type="button" className="btn btn--icon" aria-label={`${c.remove}: ${p.label}`} onClick={() => placesStore.write(places.filter((x) => x.id !== p.id))}><Icon.Close size={14} /></button>
            </div>
            {a && (
              <div className="zone-note small">
                {a.kind === "now" ? fmt(c.now, { z: a.zone }) : fmt(c.soon, { z: a.zone, d: date(a.date) })}
                {a.kind === "now" && (
                  <button type="button" className="linklike" style={{ marginLeft: 8 }} onClick={() => {
                    setAlerts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== p.id)));
                    placesStore.write(places.map((x) => (x.id === p.id ? { ...x, zone: a.zone } : x)));
                  }}>{c.ok}</button>
                )}
              </div>
            )}
          </div>
        );
      })}
      <span className="small" style={{ color: "var(--muted)" }}>{c.note}</span>
    </section>
  );
}
