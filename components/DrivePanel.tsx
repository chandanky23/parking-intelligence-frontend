"use client";
import Link from "next/link";
import { useState } from "react";
import { PANEL } from "@/lib/content/drive-panel";
import { NAV, turnText } from "@/lib/content/nav";
import { fmt, smartTime, type Locale } from "@/lib/i18n/config";
import { topOptions, type ParkKind, type ParkOption } from "@/lib/drive/parking-options";
import { formatKm, formatMin } from "@/lib/drive/route";
import type { Lane } from "@/lib/drive/route";
import type { Turn } from "@/lib/drive/nav";
import { CLASS_COLOR } from "@/lib/osm/style";
import { localParts } from "@/lib/rules/time";

export const KIND_COLOR: Record<ParkKind, string> = { free: CLASS_COLOR.free, until: CLASS_COLOR.free, limit: CLASS_COLOR.paid, paid: CLASS_COLOR.paid, garage: "#1d4ed8" };
const DIR_ARROW = { left: "←", right: "→", ahead: "↑" } as const;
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
  /** empty until the last stretch */
  options: ParkOption[];
  picked: ParkOption | null;
  now: Date | null;
  onPick: (o: ParkOption | null) => void;
  onEnd: () => void;
}

export function DrivePanel({ lang, phase, turn, destName, left, arriveAt, rerouting, offRouteText, keepOnText, options, picked, now, onPick, onEnd }: Props) {
  const P = PANEL[lang];
  const [wantOpen, setOpen] = useState(false);
  const [cat, setCat] = useState<ParkKind | null>(null);

  // the chosen one stays listed even after it is no longer "ahead of us"
  const chosen = picked ? options.find((o) => o.id === picked.id) ?? picked : null;
  const best = topOptions(options);
  const suggestion = chosen ?? best[0] ?? null;
  const hasParking = !!suggestion && phase === "active";
  const open = wantOpen && hasParking;
  const rows = open && cat
    ? [...options.filter((o) => o.kind === cat), ...(chosen?.kind === cat && !options.some((o) => o.id === chosen.id) ? [chosen] : [])].slice(0, 3)
    : [suggestion, ...best.filter((o) => o.id !== suggestion?.id)].filter((o): o is ParkOption => !!o).slice(0, 3);

  const time = (iso: string) => (now ? smartTime(lang, iso, now) : "");
  const today = (iso: string) => !!now && localParts(new Date(iso)).date === localParts(now).date;
  const money = (eur: number) => {
    const n = eur.toLocaleString(lang === "de" ? "de-DE" : "en-GB", { minimumFractionDigits: eur % 1 ? 2 : 0 });
    return lang === "de" ? `${n} €/h` : `€${n}/h`;
  };
  const stay = (m: number) => (m % 60 ? `${m} min` : `${m / 60} h`);
  const short = (o: ParkOption) =>
    o.kind === "garage" ? "P" : o.kind === "paid" ? (o.eur ? money(o.eur) : "€") : o.kind === "limit" ? (o.maxStay ? stay(o.maxStay) : "P ⏱") : "0 €";
  const hint = (o: ParkOption) => (o.kind === "until" && o.changesAt && today(o.changesAt) ? fmt(P.to, { t: time(o.changesAt) }) : null);
  const title = (o: ParkOption) =>
    o.kind === "until" ? (o.changesAt && today(o.changesAt) ? fmt(P.until, { t: time(o.changesAt) }) : P.free)
      : o.kind === "paid" && o.eur ? `${P.paid} · ${money(o.eur)}` : o.kind === "garage" && o.name ? o.name : P[o.kind];
  // a change on another day does not fit the title, so it stands in the line below
  const later = (o: ParkOption) => (o.kind === "until" && o.changesAt && !today(o.changesAt) ? fmt(P.to, { t: time(o.changesAt) }) : null);
  const place = (o: ParkOption) => [P.dir[o.dir], o.distM > 10 ? formatKm(o.distM, lang) : null, o.kind !== "garage" ? o.name : null].filter(Boolean).join(" · ");
  const rule = (o: ParkOption) =>
    o.kind === "free" ? P.noLimit
      : o.kind === "limit" ? (o.maxStay ? `${fmt(P.maxStay, { n: stay(o.maxStay) })} · ${P.disc}` : P.disc)
        : o.kind === "paid" && o.changesAt ? fmt(P.to, { t: time(o.changesAt) })
          : o.kind === "until" && o.changesAt ? fmt(P.from, { t: time(o.changesAt) }) : "";

  const tap = (o: ParkOption, big: boolean) => {
    if (!open) {
      if (big) setOpen(true); // the large one shows the details
      else onPick(o); // a small alternative is taken at once
      return;
    }
    onPick(o);
    setCat(o.kind);
  };

  const say = turn ? turnText(turn, lang) : null;
  const arrived = phase === "arrived";
  const lanes = !arrived && !rerouting && turn?.lanes && turn.inM < 400 ? turn.lanes : null;

  return (
    <>
    {/* with the parking details open there is no room beside the turn: the lanes move to the top */}
    {open && lanes && turn && (
      <div className="dp-top"><TurnArrow turn={turn} /><b>{formatKm(turn.inM, lang)}</b><Lanes lanes={lanes} /></div>
    )}
    <section className="dp" data-parking={hasParking} data-open={open} aria-label={destName}>
      <div className="dp-in">
        <div className="dp-dest" onClick={() => setOpen(false)}>
          {arrived ? (
            <div className="dp-road">{P.arrived}<span>{destName}</span></div>
          ) : (
            <>
              {/* the arrow and street below now lead to the spot, not the destination: say so first */}
              {picked && <div className="dp-tag">{P.toSpot}</div>}
              <div className="dp-turn" role="status">
                {turn && !rerouting && <TurnArrow turn={turn} />}
                {turn && !rerouting && <b>{formatKm(turn.inM, lang)}</b>}
                {!open && lanes && <Lanes lanes={lanes} />}
              </div>
              <div className="dp-road">
                {rerouting ? offRouteText : say ? (say.road ? <span className="dp-name" lang="de">{say.road}</span> : say.action) : destName}
              </div>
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
              {arrived && <Link href={`/${lang}/scan`} className="dp-btn dp-btn--solid">{P.scan}</Link>}
              {picked && !arrived && <button type="button" className="dp-btn dp-btn--solid" onClick={(e) => { e.stopPropagation(); setCat(null); onPick(null); }}>{P.cancel}</button>}
              {/* End only ends: the tap must not also resize the panel */}
              <button type="button" className="dp-btn" onClick={(e) => { e.stopPropagation(); onEnd(); }}>{P.end}</button>
            </div>
          </div>
        </div>

        {hasParking && (
          <div className="dp-park">
            {rows.map((o) => {
              const big = o.id === suggestion?.id;
              return (
                <button
                  key={o.id} type="button" className="dp-row" data-big={big} aria-pressed={picked?.id === o.id}
                  aria-label={[title(o), later(o), place(o), later(o) ? null : rule(o)].filter(Boolean).join(", ")}
                  style={{ ["--c" as string]: KIND_COLOR[o.kind] }} onClick={() => tap(o, big)}
                >
                  <span className="dp-dir" aria-hidden>{DIR_ARROW[o.dir]}</span>
                  {open ? (
                    <span className="dp-long"><b>{title(o)}</b><small>{later(o) ?? place(o)}</small>{later(o) && <small>{place(o)}</small>}{cat && !later(o) && rule(o) && <em>{rule(o)}</em>}</span>
                  ) : (
                    <span className="dp-short">{short(o)}{hint(o) && <small>{hint(o)}</small>}</span>
                  )}
                  <span className="dp-line" aria-hidden />
                </button>
              );
            })}
            {open && <p className="dp-note">{P.note}</p>}
            {open && cat && (
              <button type="button" className="dp-back" aria-label={P.back} onClick={() => { setCat(null); onPick(null); }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden><path d="M15 5l-7 7 7 7" /></svg>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
    </>
  );
}
