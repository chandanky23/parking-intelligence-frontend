"use client";
import type { Locale } from "@/lib/i18n/config";
import { DISC, discPosition } from "@/lib/content/disc";
import { track } from "@/lib/client/track";

/** A small blue-and-white parking disc with the arrow where it belongs, plus the four rules that cost people a fine. */
export function DiscHelper({ lang, time, source }: { lang: Locale; time: string; source: "map" | "result" }) {
  const c = DISC[lang];
  const pos = discPosition(time);
  const R = 46;
  return (
    <details className="pay" onToggle={(e) => { if (e.currentTarget.open) track("disc_help_opened", { source }); }}>
      <summary>{c.title}</summary>
      <div className="disc-row">
        <svg className="disc-svg" viewBox="-50 -50 100 100" role="img" aria-label={`${c.setTo} ${pos.label}`}>
          <circle r={R} fill="#1d5fa7" />
          <circle r="31" fill="#fff" />
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * 2 * Math.PI, long = i % 2 === 0;
            return <line key={i} x1={Math.sin(a) * (long ? 31 : 33)} y1={-Math.cos(a) * (long ? 31 : 33)} x2={Math.sin(a) * 36} y2={-Math.cos(a) * 36} stroke="#fff" strokeWidth={long ? 1.6 : 0.8} />;
          })}
          {Array.from({ length: 12 }, (_, i) => {
            const n = i === 0 ? 12 : i, a = (i / 12) * 2 * Math.PI;
            return <text key={n} x={Math.sin(a) * 41.5} y={-Math.cos(a) * 41.5 + 2.6} textAnchor="middle" fontSize="7" fontWeight="700" fill="#fff" fontFamily="Arial, sans-serif">{n}</text>;
          })}
          <g transform={`rotate(${pos.angle})`}>
            <path d="M0 -28 L7 -6 L0 -10 L-7 -6 Z" fill="#c8281c" />
            <circle r="3.5" fill="#1d5fa7" />
          </g>
        </svg>
        <div>
          <div className="disc-time">{pos.label}</div>
          <div className="small">{c.setTo}</div>
        </div>
      </div>
      <ol className="small">{c.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <p className="small pay-src"><a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">{c.source}</a></p>
    </details>
  );
}
