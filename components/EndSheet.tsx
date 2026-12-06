"use client";
import { useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import { PLACES } from "@/lib/content/places";
import { NOTE_MAX, TAGS, cleanTags, type Tag } from "@/lib/history";
import { sharable } from "@/lib/reports";
import { safeLocal } from "@/lib/client/safe-storage";

/** Shown when the driver ends a parking: one tap per thing worth remembering, a private note, and always a way to skip. */
export function EndSheet({ lang, onDone, onSkip, onCancel }: { lang: Locale; onDone: (tags: Tag[], note: string, share: boolean) => void; onSkip: () => void; onCancel: () => void }) {
  const c = PLACES[lang];
  const [tags, setTags] = useState<Tag[]>([]);
  const [note, setNote] = useState("");
  // sharing is always the driver's own choice; it starts off, and remembers their last answer
  const [share, setShare] = useState(() => safeLocal.getItem("di.shareReports") === "1");
  const toggle = (t: Tag) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cleanTags([...cur.filter((x) => !(t === "easy" && x === "hard") && !(t === "hard" && x === "easy")), t])));
  return (
    <div className="endsheet-back" role="presentation" onClick={onCancel}>
      <section className="endsheet" role="dialog" aria-modal="true" aria-label={c.endTitle} onClick={(e) => e.stopPropagation()}>
        <h2 className="h3">{c.endTitle}</h2>
        <p className="small">{c.endSub}</p>
        <div className="chips" role="group" aria-label={c.endTitle}>
          {TAGS.map((t) => <button key={t} type="button" className="pill" aria-pressed={tags.includes(t)} onClick={() => toggle(t)}>{c.tag[t]}</button>)}
        </div>
        {sharable(tags).length > 0 && (
          <label className="endsheet-share">
            <input type="checkbox" checked={share} onChange={(e) => { setShare(e.target.checked); safeLocal.setItem("di.shareReports", e.target.checked ? "1" : "0"); }} />
            <span><b>{c.share}</b><small>{c.shareHint}</small></span>
          </label>
        )}
        <textarea className="endsheet-note" rows={2} maxLength={NOTE_MAX} value={note} placeholder={c.notePh} aria-label={c.notePh} onChange={(e) => setNote(e.target.value)} />
        <button type="button" className="btn btn--primary" onClick={() => onDone(tags, note, share && sharable(tags).length > 0)}>{c.done}</button>
        <button type="button" className="btn btn--text" onClick={onSkip}>{c.skip}</button>
      </section>
    </div>
  );
}
