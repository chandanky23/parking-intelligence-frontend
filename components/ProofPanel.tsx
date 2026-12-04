"use client";
import { useCallback, useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import { PROOF } from "@/lib/content/proof";
import { prepareImage } from "@/lib/client/image";
import { getPosition } from "@/lib/client/geo";
import { addProof, deleteProof, listProofs, stamp, stampText, type Proof, type ProofKind } from "@/lib/client/proof";
import { consentStore } from "@/lib/client/store";
import { track } from "@/lib/client/track";
import { Icon } from "./Icon";

/** Photos for contesting a fine: they stay on this phone (see lib/client/proof.ts). `kinds` = which photo buttons to offer. */
export function ProofPanel({ lang, kinds, spotId, title }: { lang: Locale; kinds: ProofKind[]; spotId?: string; title?: string }) {
  const c = PROOF[lang];
  const [items, setItems] = useState<Proof[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(() => {
    listProofs().then((l) => { setItems(l.filter((p) => kinds.includes(p.kind))); setFailed(false); }).catch(() => { setItems([]); setFailed(true); });
  }, [kinds]);
  useEffect(() => { refresh(); }, [refresh]);

  const take = async (kind: ProofKind, file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const withPlace = !!consentStore.read()?.location;
      const pos = withPlace ? await getPosition(4000).catch(() => null) : null;
      const lat = pos?.coords.latitude, lng = pos?.coords.longitude;
      const takenAt = new Date();
      const { dataUrl } = await prepareImage(file, 0, 1280, 0.8);
      const photo = await stamp(dataUrl, stampText(takenAt, lat, lng));
      await addProof({ id: crypto.randomUUID(), takenAt: takenAt.toISOString(), kind, photo, lat, lng, spotId });
      track("proof_added", { kind });
      refresh();
    } catch { setFailed(true); } finally { setBusy(false); }
  };

  const share = async (p: Proof) => {
    const blob = await (await fetch(p.photo)).blob();
    const file = new File([blob], `parken-${p.kind}-${p.takenAt.slice(0, 16).replace(/[:T]/g, "-")}.jpg`, { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      track("proof_shared", { how: "share" });
      await navigator.share({ files: [file] }).catch(() => {});
    } else {
      track("proof_shared", { how: "download" });
      const a = document.createElement("a");
      a.href = p.photo; a.download = file.name; a.click();
    }
  };

  const when = (iso: string) => new Date(iso).toLocaleString(lang === "de" ? "de-DE" : "en-GB", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" });

  return (
    <section className="card stack proof" style={{ gap: 8 }} aria-label={title ?? c.title}>
      <h3 className="h3 row" style={{ gap: 6 }}><Icon.Camera size={16} /> {title ?? c.title}</h3>
      <p className="small" style={{ margin: 0 }}>{c.hint}</p>
      <div className="chips">
        {kinds.map((k) => (
          <label key={k} className="pill proof-add" aria-disabled={busy}>
            <Icon.Camera size={14} /> {c.add[k]}
            <input type="file" accept="image/*" capture="environment" hidden disabled={busy}
              onChange={(e) => { void take(k, e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        ))}
      </div>
      {failed && <p className="small" role="alert" style={{ margin: 0, color: "var(--warn)" }}>{c.unavailable}</p>}
      {items && items.length === 0 && !failed && <p className="small" style={{ margin: 0 }}>{c.empty}</p>}
      {items && items.length > 0 && (
        <ul className="proof-list">
          {items.slice(0, 6).map((p) => (
            <li key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.photo} alt={`${c.kind[p.kind]} ${when(p.takenAt)}`} />
              <span className="small">{c.kind[p.kind]} · {when(p.takenAt)}</span>
              <span className="row" style={{ gap: 6 }}>
                <button className="btn btn--soft proof-btn" onClick={() => void share(p)}><Icon.Share size={14} /> {c.share}</button>
                <button className="btn btn--text proof-btn" onClick={() => void deleteProof(p.id).then(refresh)}>{c.remove}</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="small" style={{ margin: 0, opacity: 0.85 }}>{c.clock}</p>
    </section>
  );
}
