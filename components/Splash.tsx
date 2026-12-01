"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import { Icon } from "@/components/Icon";
import { markSeen, shouldShow, SPLASH_FADE_MS, SPLASH_VISIBLE_MS } from "@/lib/client/splash";

type Phase = "idle" | "show" | "leaving" | "gone";

// Fallback when no storage works at all: at most once per page session.
let shownInMemory = false;

export function Splash({ t, appName }: { t: Dict["splash"]; appName: string }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const skipRef = useRef<HTMLButtonElement>(null);
  const prevFocus = useRef<Element | null>(null);

  useEffect(() => {
    let local: Storage | null = null;
    let session: Storage | null = null;
    try { local = window.localStorage; } catch {}
    try { session = window.sessionStorage; } catch {}
    if (shownInMemory || !shouldShow(local, session)) {
      return;
    }
    shownInMemory = true;
    markSeen(local, session);
    prevFocus.current = document.activeElement;
    queueMicrotask(() => setPhase("show"));
  }, []);

  const dismiss = useCallback(() => setPhase((p) => (p === "show" ? "leaving" : p)), []);

  useEffect(() => {
    if (phase === "show") {
      skipRef.current?.focus({ preventScroll: true });
      const id = setTimeout(dismiss, SPLASH_VISIBLE_MS);
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "Escape" || e.key === "Enter") dismiss();
        else if (e.key === "Tab") e.preventDefault();
      };
      window.addEventListener("keydown", onKey);
      return () => {
        clearTimeout(id);
        window.removeEventListener("keydown", onKey);
      };
    }
    if (phase === "leaving") {
      const id = setTimeout(() => {
        setPhase("gone");
        const el = prevFocus.current;
        if (el instanceof HTMLElement && el !== document.body && document.contains(el)) el.focus({ preventScroll: true });
        else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      }, SPLASH_FADE_MS);
      return () => clearTimeout(id);
    }
  }, [phase, dismiss]);

  if (phase === "idle" || phase === "gone") return null;
  const points = [
    { icon: <Icon.Camera size={22} />, text: t.pointScan },
    { icon: <Icon.Map size={22} />, text: t.pointMap },
    { icon: <Icon.Pin size={22} />, text: t.pointPark },
  ];
  return (
    <div
      className={`splash${phase === "leaving" ? " splash--out" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="splash-title"
      onClick={dismiss}
    >
      <div className="splash-body">
        <span className="mark splash-mark" aria-hidden>P</span>
        <h2 id="splash-title" className="splash-title">{appName}</h2>
        <p className="splash-lead">{t.lead}</p>
        <ul className="splash-points">
          {points.map((p) => (
            <li key={p.text}>
              <span className="splash-ic" aria-hidden>{p.icon}</span>
              <span>{p.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <button ref={skipRef} type="button" className="btn btn--soft splash-skip" onClick={dismiss}>
        {t.skip}
      </button>
    </div>
  );
}
