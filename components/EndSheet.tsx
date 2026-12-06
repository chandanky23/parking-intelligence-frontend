"use client";
import { useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import { PLACES } from "@/lib/content/places";
import { NOTE_MAX, TAGS, cleanTags, type Tag } from "@/lib/history";

/** Shown when the driver ends a parking: one tap per thing worth remembering, a private note, and always a way to skip. */
export function EndSheet({ lang, onDone, onSkip, onCancel }: { lang: Locale; onDone: (tags: Tag[], note: string) => void; onSkip: () => void; onCancel: () => void }) {
  const c = PLACES[lang];
  const [tags, setTags] = useState<Tag[]>([]);
  const [note, setNote] = useState("");
  const toggle = (t: Tag) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cleanTags([...cur.filter((x) => !(t === "easy" && x === "hard") && !(t === "hard" && x === "easy")), t])));
  return (
    <div className="endsheet-back" role="presentation" onClick={onCancel}>
      <section className="endsheet" role="dialog" aria-modal="true" aria-label={c.endTitle} onClick={(e) => e.stopPropagation()}>
        <h2 className="h3">{c.endTitle}</h2>
        <p className="small">{c.endSub}</p>
        <div className="chips" role="group" aria-label={c.endTitle}>
          {TAGS.map((t) => <button key={t} type="button" className="pill" aria-pressed={tags.includes(t)} onClick={() => toggle(t)}>{c.tag[t]}</button>)}
        </div>
        <textarea className="endsheet-note" rows={2} maxLength={NOTE_MAX} value={note} placeholder={c.notePh} aria-label={c.notePh} onChange={(e) => setNote(e.target.value)} />
        <button type="button" className="btn btn--primary" onClick={() => onDone(tags, note)}>{c.done}</button>
        <button type="button" className="btn btn--text" onClick={onSkip}>{c.skip}</button>
      </section>
    </div>
  );
}
