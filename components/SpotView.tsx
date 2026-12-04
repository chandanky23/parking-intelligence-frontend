"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import { fmt, smartTime, type Locale } from "@/lib/i18n/config";
import { googleMapsUrl } from "@/lib/client/geo";
import { spotStore } from "@/lib/client/store";
import { recordEnd } from "@/lib/client/history";
import { cancelReminders } from "@/lib/client/api";
import { Icon } from "./Icon";
import { duration } from "./VerdictCard";
import { ProofPanel } from "./ProofPanel";
import { WalkBack } from "./WalkBack";
import { WALK } from "@/lib/content/walk";
import { track } from "@/lib/client/track";

const PROOF_KINDS = ["sign" as const, "ticket" as const, "car" as const];

/** Public share page. All state lives in the URL – works for anyone, no account or database needed. */
export function SpotView({ lang, t, home }: { lang: Locale; t: Dict["spot"]; home: string }) {
  const q = useSearchParams();
  const lat = Number(q.get("lat"));
  const lng = Number(q.get("lng"));
  const until = q.get("u");
  const [now, setNow] = useState(() => new Date());
  const mine = spotStore.use();
  const [walking, setWalking] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(id);
  }, []);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (!lat && !lng)) {
    return <p className="lead center">{t.invalid}</p>;
  }

  const left = until ? Math.round((new Date(until).getTime() - now.getTime()) / 60000) : null;
  const isMine = mine && Math.abs(mine.lat - lat) < 1e-5 && Math.abs(mine.lng - lng) < 1e-5;
  const osm = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.003},${lat - 0.0018},${lng + 0.003},${lat + 0.0018}&layer=mapnik&marker=${lat},${lng}`;

  return (
    <div className="stack" style={{ gap: 14 }}>
      <section className={`verdict ${left !== null && left <= 0 ? "v-not_allowed" : left !== null && left < 20 ? "v-allowed_conditions" : "v-allowed"}`}>
        <span className="badge"><Icon.Pin size={22} /></span>
        <h1 className="headline">{t.title}</h1>
        {until ? (
          <>
            <p className="sub">{fmt(t.validUntil, { time: smartTime(lang, until, now) })}</p>
            <p className="small" style={{ margin: 0, color: "inherit", fontWeight: 600 }}>
              {left! <= 0 ? t.expired : fmt(t.remaining, { d: duration(lang, Math.max(1, left!)) })}
            </p>
          </>
        ) : (
          <p className="sub">{t.noLimit}</p>
        )}
      </section>

      {walking ? <WalkBack lang={lang} lat={lat} lng={lng} /> : (
        <>
          <iframe
            title="Map"
            src={osm}
            loading="lazy"
            style={{ width: "100%", height: 240, border: 0, borderRadius: "var(--r-md)", background: "var(--cream-2)" }}
          />
          <span className="small" style={{ marginTop: -8 }}>© OpenStreetMap</span>
          <button type="button" className="btn btn--primary" onClick={() => { setWalking(true); track("walk_back_started", {}); }}>
            <Icon.Route size={18} /> {WALK[lang].start}
          </button>
        </>
      )}
      <a className="btn btn--ghost" href={googleMapsUrl(lat, lng)} target="_blank" rel="noopener">
        <Icon.Pin size={18} /> Google Maps
      </a>
      {isMine && <ProofPanel lang={lang} kinds={PROOF_KINDS} spotId={mine?.id} />}
      {isMine && (
        <button className="btn btn--text" onClick={() => {
          if (mine) { void cancelReminders(mine.id); recordEnd(mine.id); }
          spotStore.write(null);
        }}>{t.end}</button>
      )}
      <Link href={`/${lang}`} className="btn btn--text">{home}</Link>
    </div>
  );
}
