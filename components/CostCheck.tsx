"use client";
import { useState } from "react";
import { fmt, type Locale } from "@/lib/i18n/config";
import { COST, DURATIONS, costRows } from "@/lib/content/fees";
import { track } from "@/lib/client/track";
import { duration } from "./VerdictCard";

/** Collapsed "machine or app?" table for a known hourly price. */
export function CostCheck({ lang, eur }: { lang: Locale; eur: number }) {
  const c = COST[lang];
  const [min, setMin] = useState(60);
  const money = (n: number) => n.toLocaleString(lang === "de" ? "de-DE" : "en-GB", { style: "currency", currency: "EUR" });
  return (
    <details className="pay" onToggle={(e) => { if (e.currentTarget.open) track("cost_check_opened", {}); }}>
      <summary>{c.title}</summary>
      <div className="row" style={{ gap: 6, flexWrap: "wrap", margin: "6px 0" }}>
        {DURATIONS.map((d) => <button key={d} type="button" className="pill" aria-pressed={min === d} onClick={() => setMin(d)}>{duration(lang, d)}</button>)}
      </div>
      <p className="small" style={{ margin: "0 0 4px" }}>{fmt(c.at, { e: eur.toLocaleString(lang === "de" ? "de-DE" : "en-GB") })}</p>
      <table className="cost small">
        <tbody>
          {costRows(eur, min).map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer">{c.names[r.id]}</a> : c.names[r.id]}</th>
              <td>{r.lo === r.hi ? money(r.lo) : fmt(c.upTo, { lo: money(r.lo), hi: money(r.hi) })}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small" style={{ margin: "6px 0 0", opacity: 0.85 }}>{c.note}</p>
    </details>
  );
}
