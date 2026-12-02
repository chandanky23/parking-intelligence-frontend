"use client";
import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import type { Outcome } from "@/lib/outcomes";
import { fmt } from "@/lib/i18n/config";
import { track } from "@/lib/client/track";
import { Icon } from "./Icon";

type T = Dict["nearby"];
export interface PromptContext { place: string; side: "l" | "r" | null; waitedS: number; via: "prompt" | "left"; name?: string }

/** "Did you get a spot?": two big buttons first, then optional details. Everything after the first tap is optional. */
export function ArrivalPrompt({ t, ctx, onClose }: { t: T; ctx: PromptContext; onClose: () => void }) {
  const [found, setFound] = useState<"yes" | "no" | null>(null);
  const [seen, setSeen] = useState<Outcome["spotsSeen"]>();
  const [why, setWhy] = useState<Outcome["reason"]>();
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => { first.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const send = async () => {
    if (!found) return;
    const body: Outcome = {
      place: ctx.place, side: ctx.side, found, via: ctx.via, waitedS: Math.min(3600, ctx.waitedS),
      ...(seen ? { spotsSeen: seen } : {}), ...(found === "no" && why ? { reason: why } : {}), ...(note.trim() ? { note: note.trim() } : {}),
    };
    track("outcome_sent", { found, via: ctx.via });
    setSent(true);
    fetch("/api/outcomes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
    setTimeout(onClose, 1400);
  };

  const chips = <K extends string>(map: Record<K, string>, value: K | undefined, set: (v: K | undefined) => void, label: string) => (
    <div className="stack" style={{ gap: 8 }}>
      <span className="small" id={`g-${label}`}><b>{label}</b></span>
      <div className="out-chips" role="group" aria-labelledby={`g-${label}`}>
        {(Object.keys(map) as K[]).map((k) => (
          <button key={k} type="button" className="pill" aria-pressed={value === k} onClick={() => set(value === k ? undefined : k)}>{map[k]}</button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="out-title" onClick={onClose}>
      <div className="sheet stack" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <h2 id="out-title" className="h2">{sent ? t.outThanks : ctx.via === "left" ? fmt(t.outLaterTitle, { s: ctx.name ?? "" }) : t.outTitle}</h2>
          {!sent && <button className="btn btn--icon" aria-label={t.outSkip} onClick={onClose}><Icon.Close size={16} /></button>}
        </div>

        {!sent && !found && (
          <div className="row" style={{ gap: 10 }}>
            <button ref={first} className="btn btn--primary grow" onClick={() => setFound("yes")}>{t.outYes}</button>
            <button className="btn btn--soft grow" onClick={() => setFound("no")}>{t.outNo}</button>
          </div>
        )}

        {!sent && found && (
          <>
            {found === "no" && chips(t.outWhy, why, setWhy, t.outWhyQ)}
            {chips(t.outSeen, seen, setSeen, t.outSeenQ)}
            <label className="stack" style={{ gap: 6 }}>
              <span className="small"><b>{t.outNote}</b></span>
              <textarea className="out-note" rows={2} maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby="out-hint" />
              <span id="out-hint" className="small" style={{ color: "var(--muted)" }}>{t.outNoteHint}</span>
            </label>
            <div className="row" style={{ gap: 10 }}>
              <button className="btn btn--soft" onClick={onClose}>{t.outSkip}</button>
              <button className="btn btn--primary grow" onClick={() => void send()}>{t.outSend}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
