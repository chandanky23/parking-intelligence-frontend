"use client";
import { useEffect, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import { consentStore, useMounted, type Consent } from "@/lib/client/store";
import { safeSession } from "@/lib/client/safe-storage";
import { ensureAnonymousSession } from "@/lib/supabase/browser";
import { saveMe } from "@/lib/client/api";
import { track } from "@/lib/client/track";
import { refreshPush } from "@/lib/client/push";

export const OPEN_CONSENT = "di:consent:open";

/** App-wide client bootstrap: consent sheet, anonymous session, app_opened event. */
export function ClientBoot({ consent: t }: { consent: Dict["consent"] }) {
  const consent = consentStore.use();
  const mounted = useMounted();
  const [reopened, setReopened] = useState(false);
  const [custom, setCustom] = useState(false);
  const [choice, setChoice] = useState({ analytics: true, location: true, ai: true });
  const open = reopened || (mounted && !consent);

  useEffect(() => {
    const onOpen = () => {
      const c = consentStore.read();
      if (c) setChoice({ analytics: c.analytics, location: c.location, ai: c.ai });
      setCustom(true);
      setReopened(true);
    };
    window.addEventListener(OPEN_CONSENT, onOpen);
    if (!safeSession.getItem("di.opened")) {
      safeSession.setItem("di.opened", "1");
      track("app_opened", { standalone: matchMedia("(display-mode: standalone)").matches });
    }
    return () => window.removeEventListener(OPEN_CONSENT, onOpen);
  }, []);

  useEffect(() => {
    if (!consent) return;
    void ensureAnonymousSession().then((id) => {
      if (id && !safeSession.getItem("di.pushRefreshed")) {
        safeSession.setItem("di.pushRefreshed", "1");
        void refreshPush();
      }
    });
  }, [consent]);

  const decide = async (c: Omit<Consent, "v" | "at">) => {
    consentStore.write({ v: 1, ...c, at: new Date().toISOString() });
    setReopened(false);
    setCustom(false);
    track("consent_set", c);
    await ensureAnonymousSession();
    void saveMe({ consent: c });
  };

  if (!open) return null;
  return (
    <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="sheet stack" style={{ gap: 14 }}>
        <h2 id="consent-title" className="h2">{t.title} 🅿️</h2>
        <p className="small" style={{ margin: 0 }}>{t.lead}</p>

        <div className="card" style={{ padding: 14, background: "var(--cream)" }}>
          <div className="h3" style={{ marginBottom: 6 }}>{t.required}</div>
          <ul className="list small">
            {t.requiredItems.map((i) => <li key={i}>{i}</li>)}
          </ul>
        </div>

        <div className="card" style={{ padding: "6px 14px" }}>
          <div className="h3" style={{ padding: "8px 0 2px" }}>{t.optional}</div>
          {(
            [
              ["analytics", t.analytics, t.analyticsDesc],
              ["location", t.location, t.locationDesc],
              ["ai", t.ai, t.aiDesc],
            ] as const
          ).map(([key, label, desc]) =>
            custom ? (
              <label key={key} className="toggle">
                <input
                  type="checkbox"
                  checked={choice[key]}
                  onChange={(e) => setChoice((c) => ({ ...c, [key]: e.target.checked }))}
                />
                <span>
                  <span style={{ fontWeight: 500, fontSize: 15 }}>{label}</span>
                  <br />
                  <span className="small">{desc}</span>
                </span>
              </label>
            ) : (
              <div key={key} className="toggle" style={{ cursor: "default" }}>
                <span aria-hidden>•</span>
                <span>
                  <span style={{ fontWeight: 500, fontSize: 15 }}>{label}</span>
                  <br />
                  <span className="small">{desc}</span>
                </span>
              </div>
            ),
          )}
        </div>

        {custom ? (
          <button className="btn btn--primary" onClick={() => decide(choice)}>{t.save}</button>
        ) : (
          <div className="row" style={{ gap: 10 }}>
            <button className="btn btn--ghost grow" style={{ width: "auto" }} onClick={() => decide({ analytics: false, location: false, ai: false })}>
              {t.essentials}
            </button>
            <button className="btn btn--primary grow" style={{ width: "auto" }} onClick={() => decide({ analytics: true, location: true, ai: true })}>
              {t.acceptAll}
            </button>
          </div>
        )}
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="small">{t.note}</span>
          {!custom && (
            <button className="btn btn--text" onClick={() => setCustom(true)}>{t.customize}</button>
          )}
        </div>
      </div>
    </div>
  );
}
