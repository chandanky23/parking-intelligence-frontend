"use client";
import { useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import { detectPlatform } from "@/lib/client/platform";
import { useMounted } from "@/lib/client/store";

/** Step-by-step "install on iPhone" help that matches the browser the visitor is in. */
export function InstallHelp({ t, always = false }: { t: Dict["install"]; always?: boolean }) {
  const mounted = useMounted();
  const [copied, setCopied] = useState(false);
  if (!mounted) return null;
  const p = detectPlatform();
  if (!always && (!p.ios || p.standalone)) return null;
  if (p.standalone) return null;

  const notSafari = p.browser !== "safari";
  const note = p.browser === "inapp" ? t.inappNote : notSafari ? t.browserNote : null;

  return (
    <div className="small stack" style={{ background: "var(--cream)", borderRadius: 12, padding: 12, gap: 8 }}>
      <strong>{t.title}</strong>
      <span>{t.why}</span>
      {note && <span style={{ color: "var(--warn)" }}>{note}</span>}
      {notSafari && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <span>{t.openInSafari}</span>
          <button
            className="btn btn--soft"
            style={{ height: 36, fontSize: 14 }}
            onClick={async () => {
              await navigator.clipboard?.writeText(location.href.split("#")[0]).catch(() => {});
              setCopied(true);
            }}
          >
            {copied ? t.copied : t.copy}
          </button>
        </div>
      )}
      <ol className="list" style={{ paddingLeft: 20 }}>
        {t.steps.map((s) => <li key={s}>{s}</li>)}
      </ol>
      <span>{t.then}</span>
    </div>
  );
}
