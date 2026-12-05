"use client";
import Link from "next/link";
import { WALK } from "@/lib/content/walk";
import { useEffect, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import { fmt, smartTime, type Locale } from "@/lib/i18n/config";
import { getPosition, googleMapsUrl, whatsappUrl } from "@/lib/client/geo";
import { spotStore, type Spot } from "@/lib/client/store";
import { recordPark } from "@/lib/client/history";
import { track } from "@/lib/client/track";
import type { Verdict } from "@/lib/rules/types";
import { Icon } from "./Icon";
import { ReminderPanel } from "./ReminderPanel";
import { PayExplainer } from "./PayExplainer";
import { ProofPanel } from "./ProofPanel";

const PROOF_KINDS = ["sign" as const, "ticket" as const, "car" as const];

/** "I'll park here": locate → save spot on device → share via Google Maps / WhatsApp / native / copy. */
export function ParkSheet({
  lang, verdict: verdictNow, scanId, temporary, t: dict, onClose, at,
}: {
  lang: Locale;
  verdict: Verdict;
  /** Known position (e.g. a street picked on the map). Without it the device location is used. */
  at?: { lat: number; lng: number };
  scanId?: string;
  temporary: boolean;
  t: Pick<Dict, "park" | "remind" | "verdict" | "install">;
  onClose: () => void;
}) {
  const t = dict.park;
  // snapshot: the verdict is recomputed every 30 s by the parent, the saved spot must not change while this sheet is open
  const [verdict] = useState(verdictNow);
  const make = (lat: number, lng: number): Spot => ({
    id: crypto.randomUUID(), lat, lng, parkedAt: new Date().toISOString(), leaveBy: verdict.leaveBy, status: verdict.status, scanId,
  });
  const [fixed] = useState<Spot | null>(() => (at ? make(at.lat, at.lng) : null));
  const [located, setLocated] = useState<Spot | null>(null);
  const spot = fixed ?? located;
  const [denied, setDenied] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (fixed) {
      spotStore.write(fixed);
      recordPark(fixed);
      track("park_here", { status: verdict.status, hasLimit: !!fixed.leaveBy, source: "map" });
      return;
    }
    let alive = true;
    getPosition()
      .then((pos) => {
        if (!alive) return;
        const s = make(pos.coords.latitude, pos.coords.longitude);
        spotStore.write(s);
        recordPark(s);
        setLocated(s);
        track("park_here", { status: verdict.status, hasLimit: !!verdict.leaveBy, source: "scan" });
      })
      .catch(() => alive && setDenied(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per opened sheet
  }, []);

  const shareUrl = spot
    ? `${location.origin}/${lang}/spot?${new URLSearchParams({
        lat: spot.lat.toFixed(6),
        lng: spot.lng.toFixed(6),
        t: spot.parkedAt,
        ...(spot.leaveBy ? { u: spot.leaveBy } : {}),
      })}`
    : "";
  const text = fmt(t.shareText, {
    until: spot?.leaveBy ? fmt(t.shareUntil, { time: smartTime(lang, spot.leaveBy) }) : "",
    url: shareUrl,
  });

  return (
    <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="park-title" onClick={onClose}>
      <div className="sheet stack" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 id="park-title" className="h2">{spot ? t.saved : t.title}</h2>
          <button className="btn btn--icon" aria-label="Close" onClick={onClose}><Icon.Close size={16} /></button>
        </div>
        {!spot && !denied && <p className="small">{t.locating}</p>}
        {denied && <p className="small" style={{ color: "var(--bad)" }}>{t.locationDenied}</p>}
        {spot && (
          <ReminderPanel
            lang={lang}
            verdict={verdict}
            spot={spot}
            spotPath={shareUrl.slice(location.origin.length)}
            temporary={temporary}
            t={{ remind: dict.remind, verdict: dict.verdict, install: dict.install }}
          />
        )}
        {spot && verdict.requirements.some((q) => q.type === "ticket") && <PayExplainer lang={lang} source="park" />}
        {spot && <ProofPanel lang={lang} kinds={PROOF_KINDS} spotId={spot.id} />}
        {spot && (
          <div className="stack" style={{ gap: 10 }}>
            <Link className="btn btn--primary" href={shareUrl.slice(location.origin.length)}>
              <Icon.Route size={18} /> {WALK[lang].open}
            </Link>
            <a className="btn btn--ghost" href={googleMapsUrl(spot.lat, spot.lng)} target="_blank" rel="noopener"
              onClick={() => track("spot_shared", { channel: "google_maps" })}>
              <Icon.Map size={18} /> {t.googleMaps}
            </a>
            <a className="btn btn--ghost" href={whatsappUrl(text)} target="_blank" rel="noopener"
              onClick={() => track("spot_shared", { channel: "whatsapp" })}>
              <Icon.Chat size={18} /> {t.whatsapp}
            </a>
            <div className="row" style={{ gap: 10 }}>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button className="btn btn--soft grow" onClick={() => {
                  track("spot_shared", { channel: "native" });
                  navigator.share({ text, url: shareUrl }).catch(() => {});
                }}>
                  <Icon.Share size={16} /> {t.share}
                </button>
              )}
              <button className="btn btn--soft grow" onClick={async () => {
                track("spot_shared", { channel: "copy" });
                await navigator.clipboard?.writeText(shareUrl).catch(() => {});
                setCopied(true);
              }}>
                <Icon.Link size={16} /> {copied ? t.copied : t.copy}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
