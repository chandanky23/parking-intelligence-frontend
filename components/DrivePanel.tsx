"use client";
import Link from "next/link";
import { PANEL } from "@/lib/content/drive-panel";
import { NAV, turnText } from "@/lib/content/nav";
import { fmt, type Locale } from "@/lib/i18n/config";
import { formatKm, formatMin, type Lane } from "@/lib/drive/route";
import type { Turn } from "@/lib/drive/nav";
import type { Ahead } from "@/lib/drive/ahead";
import { CLASS_COLOR } from "@/lib/osm/style";
import type { LiveTag } from "@/lib/reports";

const TURN_PATH: Record<string, string> = { right: "M7 21V10a2 2 0 0 1 2-2h9M13 3l5 5-5 5", left: "M17 21V10a2 2 0 0 0-2-2H6M11 3L6 8l5 5", straight: "M12 21V4M6 10l6-6 6 6" };

/** The lanes as big tiles: the ones to be in are lime. */
function Lanes({ lanes }: { lanes: Lane[] }) {
  return (
    <div className="dp-lanes" aria-hidden>
      {lanes.map((l, i) => {
        const side = l.dir.includes("left") || l.dir === "uturn" ? "left" : l.dir.includes("right") ? "right" : "straight";
        const slight = l.dir.startsWith("slight");
        return (
          <i key={i} data-valid={l.valid}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6">
              {slight
                ? <path d="M9 21v-8l8-8M9 5h8v8" transform={side === "left" ? "matrix(-1 0 0 1 24 0)" : undefined} />
                : <path d={TURN_PATH[side]} />}
            </svg>
          </i>
        );
      })}
    </div>
  );
}

function TurnArrow({ turn }: { turn: Turn }) {
  const m = turn.modifier ?? "";
  if (turn.type === "arrive") return <span className="dp-psign" aria-hidden>P</span>;
  // the common turns are drawn; anything unusual keeps its symbol
  const path = turn.type === "roundabout" || turn.type === "rotary" || m === "uturn" ? null : m.includes("right") ? TURN_PATH.right : m.includes("left") ? TURN_PATH.left : TURN_PATH.straight;
  return path
    ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden><path d={path} /></svg>
    : <span className="dp-glyph" aria-hidden>{turnText(turn, "en").arrow}</span>;
}

/** What the line colours mean, shown while they are on the driving map. */
export function ParkKey({ lang }: { lang: Locale }) {
  const P = PANEL[lang];
  return (
    <p className="dp-key">
      {(["free", "paid", "residents", "ban"] as const).map((c) => (
        <span key={c}><i style={{ background: CLASS_COLOR[c] }} aria-hidden />{P.key[c]}</span>
      ))}
      <span>{P.noColour}</span>
    </p>
  );
}

interface Props {
  lang: Locale;
  phase: "active" | "arrived";
  turn: Turn | null;
  destName: string;
  /** metres and seconds left on the current route */
  left: { m: number; s: number } | null;
  arriveAt: string;
  rerouting: boolean;
  offRouteText: string;
  keepOnText: string | null;
  onEnd: () => void;
  /** walking back to the parked car: its own words on arrival, and no sign to scan */
  arrivedText?: string;
}

/** The footer while driving or walking: only the way to the destination. Parking is shown on the map itself. */
export function DrivePanel({ lang, phase, turn, destName, left, arriveAt, rerouting, offRouteText, keepOnText, onEnd, arrivedText }: Props) {
  const P = PANEL[lang];
  const say = turn ? turnText(turn, lang) : null;
  const arrived = phase === "arrived";
  const next = !arrived && !rerouting && turn?.then ? turnText(turn.then, lang) : null;
  const lanes = !arrived && !rerouting && turn?.lanes && turn.inM < 400 ? turn.lanes : null;

  return (
    <section className="dp" aria-label={destName}>
      {arrived ? (
        <div className="dp-road">{arrivedText ?? <>{P.arrived}<span>{destName}</span></>}</div>
      ) : (
        <>
          <div className="dp-turn" role="status">
            {turn && !rerouting && <TurnArrow turn={turn} />}
            {turn && !rerouting && <b>{formatKm(turn.inM, lang)}</b>}
            {lanes && <Lanes lanes={lanes} />}
          </div>
          <div className="dp-road">
            {rerouting ? offRouteText : say ? (say.road ? <span className="dp-name" lang="de">{say.road}</span> : say.action) : destName}
          </div>
          {next && <div className="dp-then"><span>{PANEL[lang].ahead.then}</span><b aria-hidden>{next.arrow}</b>{next.road || next.action}</div>}
        </>
      )}
      <div className="dp-foot">
        {!arrived && (
          <div className="dp-eta">
            <span>{left && !rerouting ? `${formatMin(left.s)} · ${formatKm(left.m, lang)} · ${fmt(NAV[lang].arrive, { t: arriveAt })}` : destName}</span>
            {keepOnText && <span>{keepOnText}</span>}
          </div>
        )}
        <div className="dp-actions">
          {arrived && !arrivedText && <Link href={`/${lang}/scan`} className="dp-btn dp-btn--solid">{P.scan}</Link>}
          <button type="button" className="dp-btn" onClick={onEnd}>{P.end}</button>
        </div>
      </div>
    </section>
  );
}

/** A small road seen from above: a coloured bar on the side(s) of the road where you can park. */
function RoadIcon({ side, color }: { side: Ahead["side"]; color: string }) {
  return (
    <svg className="ph-road" viewBox="0 0 36 40" aria-hidden>
      <rect x="11" y="0" width="14" height="40" fill="#56627f" />
      <path d="M18 3v6M18 15v6M18 27v6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      {side !== "right" && <rect x="3" y="4" width="6" height="32" rx="3" fill={color} stroke="#fff" strokeWidth="1.5" />}
      {side !== "left" && <rect x="27" y="4" width="6" height="32" rx="3" fill={color} stroke="#fff" strokeWidth="1.5" />}
    </svg>
  );
}

/** The strip at the top while looking for a space: what kind of parking comes next, on which side, and how far. */
export function ParkHead({ lang, items, flags = {} }: { lang: Locale; items: Ahead[]; flags?: Record<string, LiveTag | undefined> }) {
  const A = PANEL[lang].ahead;
  const when = (a: Ahead) => (a.distM < 15 ? A.here : fmt(A.inD, { d: formatKm(a.distM, lang) }));
  const [first, ...rest] = items;
  return (
    <div className="ph" role="status" aria-live="polite">
      {!first ? <span className="ph-none">{A.none}</span> : (
        <>
          <div className="ph-main">
            <RoadIcon side={first.side} color={CLASS_COLOR[first.cls]} />
            <span className="ph-text"><b>{A.phrase[first.cls]}</b><span>{A.side[first.side]}{flags[first.key] && <> · <span className="ph-flag">⚠ {A.flag[flags[first.key]!]}</span></>}</span></span>
            <em>{when(first)}</em>
          </div>
          {rest[0] && (
            <div className="ph-next">
              <i style={{ background: CLASS_COLOR[rest[0].cls] }} aria-hidden />
              {A.phrase[rest[0].cls]} · {A.side[rest[0].side]} · {when(rest[0])}{flags[rest[0].key] && ` · ⚠ ${A.flag[flags[rest[0].key]!]}`}
            </div>
          )}
        </>
      )}
    </div>
  );
}
