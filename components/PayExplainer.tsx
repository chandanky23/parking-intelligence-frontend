"use client";
import type { Locale } from "@/lib/i18n/config";
import { PAY } from "@/lib/content/pay";
import { track } from "@/lib/client/track";
import { CostCheck } from "./CostCheck";

/** Collapsed "How do I pay?" disclosure. `machine` is the existing "Ticket machine N m away" text, when known. */
export function PayExplainer({ lang, source, machine, eur }: { lang: Locale; source: "map" | "result" | "park"; machine?: string | null; /** hourly price, when known */ eur?: number }) {
  const c = PAY[lang];
  return (
    <>
    <details className="pay" onToggle={(e) => { if (e.currentTarget.open) track("pay_explainer_opened", { source }); }}>
      <summary>{c.title}</summary>
      <ol className="small">
        {c.steps.map((s) => <li key={s}>{s}</li>)}
        {machine && <li>{machine}</li>}
      </ol>
      <p className="small pay-src"><a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">{c.source}</a></p>
    </details>
    {eur ? <CostCheck lang={lang} eur={eur} /> : null}
    </>
  );
}
