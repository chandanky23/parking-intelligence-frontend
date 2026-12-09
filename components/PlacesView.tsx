"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fmt, type Locale } from "@/lib/i18n/config";
import { PLACES } from "@/lib/content/places";
import { MAX_PLACES, placesStore } from "@/lib/client/places";
import { historyStore } from "@/lib/client/history";
import { spotStore, useMounted } from "@/lib/client/store";
import { cancelReminders } from "@/lib/client/api";
import { track } from "@/lib/client/track";
import { PAGE, parkedMinutes, type Visit } from "@/lib/history";
import { distanceM } from "@/lib/osm/geo";
import { Icon } from "./Icon";
import { duration } from "./VerdictCard";

/** "My places": favourites and the parking history, both kept on this device. */
export function PlacesView({ lang }: { lang: Locale }) {
  const c = PLACES[lang];
  const mounted = useMounted();
  const places = placesStore.use();
  const history = historyStore.use();
  const [tab, setTab] = useState<"fav" | "history">("fav");
  const [shown, setShown] = useState(PAGE);
  const more = useRef<HTMLDivElement>(null);

  // endless scroll: show the next page when the end of the list comes into view
  useEffect(() => {
    const el = more.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setShown((n) => n + PAGE); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [tab, shown, history.length]);

  if (!mounted) return <div className="skeleton" style={{ height: 200 }} />;

  const open = (t: "fav" | "history") => { setTab(t); setShown(PAGE); track("places_opened", { tab: t }); };
  const favAt = (lat: number, lng: number) => places.find((p) => distanceM(p.lat, p.lng, lat, lng) < 30);
  const toggle = (v: Visit) => {
    const f = favAt(v.lat, v.lng);
    if (f) return placesStore.write(places.filter((p) => p.id !== f.id));
    if (places.length >= MAX_PLACES) return;
    placesStore.write([...places, { id: crypto.randomUUID(), label: v.street ?? c.unnamed, lat: v.lat, lng: v.lng, zone: v.zone }]);
    track("place_saved", {});
  };
  // deleting the entry of the car that is parked right now also forgets the parked car (and its reminders)
  const forgetSpot = (ids: string[]) => {
    const spot = spotStore.read();
    if (!spot || !ids.includes(spot.id)) return;
    void cancelReminders(spot.id);
    spotStore.write(null);
  };
  const remove = (id: string) => { forgetSpot([id]); historyStore.write(history.filter((x) => x.id !== id)); };
  const links = (lat: number, lng: number) => (
    <>
      <Link className="pill" href={`/${lang}/nearby?at=${lat.toFixed(6)},${lng.toFixed(6)}`}><Icon.Map size={14} /> {c.showMap}</Link>
      <Link className="pill" href={`/${lang}/spot?lat=${lat.toFixed(6)}&lng=${lng.toFixed(6)}`}><Icon.Route size={14} /> {c.walk}</Link>
    </>
  );
  const exportAll = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ favourites: places, history }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-places.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const when = (iso: string) => new Date(iso).toLocaleString(lang === "de" ? "de-DE" : "en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row" role="group" aria-label={c.mine} style={{ gap: 8 }}>
        <button type="button" className="pill" aria-pressed={tab === "fav"} onClick={() => open("fav")}>★ {c.favourites} ({places.length})</button>
        <button type="button" className="pill" aria-pressed={tab === "history"} onClick={() => open("history")}>{c.history} ({history.length})</button>
      </div>

      {tab === "fav" && (
        <>
          {!places.length && <p className="small">{c.noFav}</p>}
          {places.map((p) => (
            <section key={p.id} className="card stack" style={{ gap: 8 }}>
              <div className="row" style={{ gap: 8 }}>
                <span className="grow h3">★ {p.label}{p.zone ? <span className="small"> · {fmt(c.zone, { z: p.zone })}</span> : null}</span>
                <button type="button" className="btn btn--icon" aria-label={`${c.remove}: ${p.label}`} onClick={() => placesStore.write(places.filter((x) => x.id !== p.id))}><Icon.Close size={14} /></button>
              </div>
              <div className="chips">
                {links(p.lat, p.lng)}
                <button type="button" className="pill" onClick={() => {
                  const label = prompt(c.renameAsk, p.label)?.trim().slice(0, 40);
                  if (label) placesStore.write(places.map((x) => (x.id === p.id ? { ...x, label } : x)));
                }}>{c.rename}</button>
              </div>
            </section>
          ))}
        </>
      )}

      {tab === "history" && (
        <>
          {!history.length && <p className="small">{c.noHist}</p>}
          {history.slice(0, shown).map((v) => {
            const min = parkedMinutes(v), fav = favAt(v.lat, v.lng);
            return (
              <section key={v.id} className="card stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 8 }}>
                  <span className="grow">
                    <span className="h3">{v.street ?? c.unnamed}</span>
                    <br />
                    <span className="small">{[when(v.parkedAt), min ? fmt(c.parkedFor, { d: duration(lang, min) }) : null, v.zone ? fmt(c.zone, { z: v.zone }) : null].filter(Boolean).join(" · ")}</span>
                  </span>
                  <button type="button" className="btn btn--icon" aria-pressed={!!fav} aria-label={`${c.save}: ${v.street ?? c.unnamed}`} disabled={!fav && places.length >= MAX_PLACES} onClick={() => toggle(v)}>{fav ? "★" : "☆"}</button>
                  <button type="button" className="btn btn--icon" aria-label={`${c.remove}: ${when(v.parkedAt)}`} onClick={() => remove(v.id)}><Icon.Close size={14} /></button>
                </div>
                {(v.tags?.length || v.note) && (
                  <div className="chips">
                    {v.tags?.map((tg) => <span key={tg} className="pill pill--tag">{c.tag[tg]}</span>)}
                    {v.note && <span className="small" style={{ flexBasis: "100%" }}>“{v.note}”</span>}
                  </div>
                )}
                <div className="chips">{links(v.lat, v.lng)}</div>
              </section>
            );
          })}
          {shown < history.length && <div ref={more} className="small center">…</div>}
        </>
      )}

      <p className="small" style={{ color: "var(--muted)" }}>{c.local}</p>
      {(places.length > 0 || history.length > 0) && <button type="button" className="btn btn--soft" onClick={exportAll}>{c.export}</button>}
      {tab === "history" && history.length > 0 && (
        <button type="button" className="btn btn--text" style={{ color: "var(--bad)" }} onClick={() => { if (confirm(c.clearAsk)) { forgetSpot(history.map((v) => v.id)); historyStore.write(null); } }}>{c.clear}</button>
      )}
    </div>
  );
}
