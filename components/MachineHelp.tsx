"use client";
import type { Locale } from "@/lib/i18n/config";
import { HOTLINE, MACHINE, otherMachines } from "@/lib/content/machine";
import { track } from "@/lib/client/track";
import { ProofPanel } from "./ProofPanel";

const KINDS = ["machine" as const];

/** Collapsed "Machine broken?" help. `machines` = the nearest ticket machines to the place, nearest first (the first is the one the driver means). */
export function MachineHelp({ lang, machines }: { lang: Locale; machines: { distM: number }[] }) {
  const c = MACHINE[lang];
  const others = otherMachines(machines);
  const m = (n: number) => `${n} m`;
  return (
    <details className="pay" onToggle={(e) => { if (e.currentTarget.open) track("machine_help_opened", {}); }}>
      <summary>{c.title}</summary>
      <p className="small" style={{ margin: "4px 0 0" }}>{c.lead}</p>
      <ul className="small">{c.points.map((p) => <li key={p}>{p}</li>)}</ul>
      <div className="small"><b>{c.others}</b></div>
      {others.length === 0 ? <p className="small" style={{ margin: "2px 0" }}>{c.none}</p> : (
        <ul className="small">{others.map((o) => <li key={o.distM}>{m(o.distM)}, {o.near ? c.near : c.far}</li>)}</ul>
      )}
      <p className="small" style={{ margin: "4px 0" }}>{c.hotline} <a href={HOTLINE.tel} style={{ fontWeight: 600 }}>{HOTLINE.label}</a></p>
      <ProofPanel lang={lang} kinds={KINDS} title={c.proofTitle} />
      <p className="small" style={{ margin: "6px 0 0", opacity: 0.85 }}>{c.caveat}</p>
      <p className="small pay-src"><a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">{c.source}</a></p>
    </details>
  );
}
