"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import type { Locale } from "@/lib/i18n/config";
import { profileStore, scanCache, useMounted, type StoredScan } from "@/lib/client/store";
import { fetchScan, sendFeedback } from "@/lib/client/api";
import { track } from "@/lib/client/track";
import { evaluate } from "@/lib/rules/evaluate";
import { SAMPLES } from "@/lib/demo";
import { verifiedCode } from "@/lib/signs/verified";
import { Icon } from "./Icon";
import { VerdictCard } from "./VerdictCard";
import { ParkSheet } from "./ParkSheet";
import { PayExplainer } from "./PayExplainer";
import { RentalNote } from "./RentalNote";

type T = Pick<Dict, "verdict" | "req" | "result" | "park" | "remind" | "install" | "common">;

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function loadDemo(id: string, lang: Locale): StoredScan | null {
  const s = SAMPLES.find((x) => `demo-${x.id}` === id);
  return s ? { id, reading: s.reading(lang), createdAt: new Date().toISOString(), image: s.image, demo: true } : null;
}

export function ResultView({ lang, t }: { lang: Locale; t: T }) {
  const { id } = useParams<{ id: string }>();
  const mounted = useMounted();
  const [remote, setRemote] = useState<{ id: string; scan: StoredScan | null } | null>(null);
  const [parkOpen, setParkOpen] = useState(false);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const profile = profileStore.use();
  const now = useNow();

  // Device first (instant), then the server (e.g. after the tab was closed).
  const local = useMemo(
    () => (mounted ? (id.startsWith("demo-") ? loadDemo(id, lang) : scanCache.get(id)) : undefined),
    [mounted, id, lang],
  );
  useEffect(() => {
    if (local !== null) return;
    let alive = true;
    fetchScan(id).then((r) => alive && setRemote({ id, scan: r ?? null }));
    return () => {
      alive = false;
    };
  }, [local, id]);
  const scan: StoredScan | null | undefined =
    local ?? (local === null && remote?.id === id ? remote.scan : undefined);

  const verdict = useMemo(() => (scan ? evaluate(scan.reading, now, profile) : null), [scan, now, profile]);

  if (scan === undefined) {
    return (
      <main className="app stack">
        <div className="skeleton" style={{ height: 40, width: 40, borderRadius: 999 }} />
        <div className="skeleton" style={{ height: 180 }} />
        <div className="skeleton" style={{ height: 120 }} />
      </main>
    );
  }
  if (!scan || !verdict) {
    return (
      <main className="app stack" style={{ justifyContent: "center" }}>
        <p className="lead center">{t.result.notFound}</p>
        <Link href={`/${lang}/scan`} className="btn btn--primary"><Icon.Camera /> {t.result.scanAgain}</Link>
      </main>
    );
  }

  const r = scan.reading;
  const regs = r.regulations;
  const showProfileHint =
    (regs.some((x) => x.kind === "residents_only" || x.exemptions?.includes("residents")) && !profile.residentZone) ||
    (regs.some((x) => x.kind === "ev_charging_only" || x.exemptions?.includes("ev")) && !profile.ev) ||
    (regs.some((x) => x.kind === "disabled_only" || x.exemptions?.includes("disabled")) && !profile.disabledBadge);

  const giveFeedback = (value: "correct" | "wrong") => {
    setFeedback(value);
    track("scan_feedback", { value, status: verdict.status });
    if (!scan.demo) void sendFeedback(scan.id, value);
  };

  return (
    <main className="app stack" style={{ gap: 14 }}>
      <header className="topbar">
        <Link href={`/${lang}`} className="btn btn--icon" aria-label={t.common.back}><Icon.Back size={18} /></Link>
        <span className="eyebrow row" style={{ gap: 6 }}>
          <span className="dot" style={{ color: "var(--ok)" }} /> {t.result.liveUpdate}
        </span>
        <span style={{ width: 40 }} />
      </header>

      <VerdictCard v={verdict} kind={r.kind} lang={lang} now={now} t={t} />

      {r.kind === "parking_sign" && verdict.requirements.some((q) => q.type === "ticket") && <PayExplainer lang={lang} source="result" />}
      {r.kind === "parking_sign" && (verdict.status === "not_allowed" || verdict.status === "residents_only") && <RentalNote lang={lang} kind="result" />}

      {showProfileHint && (
        <Link href={`/${lang}/settings`} className="card small row" style={{ textDecoration: "none", gap: 10 }}>
          <Icon.Sparkle size={16} />
          <span className="grow">{t.result.profileHint}</span>
          <strong style={{ color: "var(--accent)" }}>{t.result.profileLink} →</strong>
        </Link>
      )}

      {r.kind === "parking_sign" && (
        <div className="row" style={{ gap: 10 }}>
          <button className="btn btn--primary grow" style={{ width: "auto" }} onClick={() => setParkOpen(true)} disabled={!verdict.canParkNow}>
            <Icon.Pin size={18} /> {t.result.parkHere}
          </button>
          <Link href={`/${lang}/scan`} className="btn btn--ghost" style={{ width: "auto" }} aria-label={t.result.scanAgain}>
            <Icon.Camera size={18} />
          </Link>
        </div>
      )}
      {r.kind !== "parking_sign" && (
        <Link href={`/${lang}/scan`} className="btn btn--primary"><Icon.Camera size={18} /> {t.result.scanAgain}</Link>
      )}

      <section className="card stack" style={{ gap: 10 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 className="h3">{t.result.aiTitle}</h2>
          <span className="pill" style={{ fontSize: 12 }}><Icon.Sparkle size={11} /> {t.result.aiBadge} · {t.result.confidence[r.confidence]}</span>
        </div>
        {scan.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={scan.image} alt="" className="thumb" />
        )}
        <p style={{ margin: 0, lineHeight: 1.5 }}>{r.explanation}</p>
        {r.signs.length > 0 && (
          <div className="chips" aria-label={t.result.signs}>
            {r.signs.map((s, i) => (
              <span key={i} className="pill">{verifiedCode(s.code) ? <span className="mono muted">{verifiedCode(s.code)}</span> : null}{s.name}</span>
            ))}
          </div>
        )}
        {r.detectedText && (
          <details>
            <summary className="small" style={{ cursor: "pointer" }}>{t.result.detected}</summary>
            <p className="mono small" style={{ whiteSpace: "pre-wrap" }}>{r.detectedText}</p>
          </details>
        )}
        {r.warnings.length > 0 && (
          <div className="small" style={{ color: "var(--warn)" }}>
            <strong>{t.result.warnings}:</strong>
            <ul className="list">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          </div>
        )}
      </section>

      <section className="card row" style={{ justifyContent: "space-between" }}>
        {feedback ? (
          <span className="small">{t.result.thanks}</span>
        ) : (
          <>
            <span className="small">{t.result.feedbackQ}</span>
            <span className="row">
              <button className="btn btn--soft" style={{ height: 38 }} onClick={() => giveFeedback("correct")}>👍 {t.result.yes}</button>
              <button className="btn btn--soft" style={{ height: 38 }} onClick={() => giveFeedback("wrong")}>👎 {t.result.no}</button>
            </span>
          </>
        )}
      </section>

      <p className="small" style={{ margin: "4px 4px 0" }}>{t.result.disclaimer}</p>

      {parkOpen && (
        <ParkSheet
          lang={lang}
          verdict={verdict}
          scanId={scan.demo ? undefined : scan.id}
          temporary={regs.some((x) => !!x.validFrom)}
          t={{ park: t.park, remind: t.remind, verdict: t.verdict, install: t.install }}
          onClose={() => setParkOpen(false)}
        />
      )}
    </main>
  );
}
