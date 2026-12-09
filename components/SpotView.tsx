"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import { fmt, smartTime, type Locale } from "@/lib/i18n/config";
import { googleMapsUrl } from "@/lib/client/geo";
import { spotStore } from "@/lib/client/store";
import { historyStore, recordEnd } from "@/lib/client/history";
import { tagVisit, type Tag } from "@/lib/history";
import { EndSheet } from "./EndSheet";
import { cancelReminders, sendReports } from "@/lib/client/api";
import { sharable } from "@/lib/reports";
import { cellsAround, loadCell } from "@/lib/osm/cells";
import { nearestWays } from "@/lib/osm/query";
import { Icon } from "./Icon";
import { duration } from "./VerdictCard";
import { ProofPanel } from "./ProofPanel";
import { WalkBack } from "./WalkBack";
import { StaticSpot } from "./StaticSpot";
import { WALK } from "@/lib/content/walk";
import { track } from "@/lib/client/track";

const PROOF_KINDS = ["sign" as const, "ticket" as const, "car" as const];

/** Public share page. All state lives in the URL – works for anyone, no account or database needed. */
export function SpotView({ lang, t, home }: { lang: Locale; t: Dict["spot"]; home: string }) {
  const q = useSearchParams();
  const router = useRouter();
  const lat = Number(q.get("lat"));
  const lng = Number(q.get("lng"));
  const until = q.get("u");
  const [now, setNow] = useState(() => new Date());
  const mine = spotStore.use();
  const [walking, setWalking] = useState(false);
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(id);
  }, []);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (!lat && !lng)) {
    return <p className="lead center">{t.invalid}</p>;
  }

  const finish = (id: string, tags?: Tag[], note = "", share = false) => {
    void cancelReminders(id);
    if (share && tags) {
      // only what the driver ticked and chose to share: the street (id and side) and the tags, nothing else
      const found = sharable(tags);
      void (async () => {
        const cells = (await Promise.all(cellsAround(lat, lng).map(loadCell))).filter((c) => c !== null);
        const near = nearestWays(cells, lat, lng, 40)[0];
        if (near && found.length) { await sendReports(near.way.id, near.side, found); track("report_shared", { tags: found.length }); }
      })().catch(() => {});
    }
    if (tags) historyStore.write(tagVisit(historyStore.read(), id, tags, note));
    recordEnd(id);
    spotStore.write(null);
    // the car is gone: leave this page, or it would still offer to walk to it (replace, so "back" does not return here)
    router.replace(`/${lang}`);
  };
  const openWalk = () => { setWalking(true); track("walk_back_started", {}); };
  const left = until ? Math.round((new Date(until).getTime() - now.getTime()) / 60000) : null;
  const isMine = mine && Math.abs(mine.lat - lat) < 1e-5 && Math.abs(mine.lng - lng) < 1e-5;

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

      <StaticSpot lat={lat} lng={lng} label={WALK[lang].start} onOpen={openWalk} />
      <span className="small" style={{ marginTop: -8 }}>© OpenFreeMap, OpenMapTiles · © OpenStreetMap</span>
      <button type="button" className="btn btn--primary" onClick={openWalk}>
        <Icon.Route size={18} /> {WALK[lang].start}
      </button>
      {walking && <WalkBack lang={lang} lat={lat} lng={lng} onClose={() => setWalking(false)} />}
      <a className="btn btn--ghost" href={googleMapsUrl(lat, lng)} target="_blank" rel="noopener">
        <Icon.Pin size={18} /> Google Maps
      </a>
      {isMine && <ProofPanel lang={lang} kinds={PROOF_KINDS} spotId={mine?.id} />}
      {isMine && <button className="btn btn--text" onClick={() => setEnding(true)}>{t.end}</button>}
      {isMine && ending && mine && (
        <EndSheet
          lang={lang}
          onCancel={() => setEnding(false)}
          onSkip={() => finish(mine.id)}
          onDone={(tags, note, share) => finish(mine.id, tags, note, share)}
        />
      )}
      <Link href={`/${lang}`} className="btn btn--text">{home}</Link>
    </div>
  );
}
