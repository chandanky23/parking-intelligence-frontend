"use client";
import { useMemo, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import { fmt, formatDuration, smartTime, type Locale } from "@/lib/i18n/config";
import type { Verdict } from "@/lib/rules/types";
import { buildMessage, calendarEvent, recommended, reminderOptions, type ReminderOption } from "@/lib/reminders/plan";
import { cancelReminders, createReminders } from "@/lib/client/api";
import { detectPush, enablePush } from "@/lib/client/push";
import { spotStore, useMounted, type Spot } from "@/lib/client/store";
import { ensureAnonymousSession } from "@/lib/supabase/browser";
import { track } from "@/lib/client/track";
import { Icon } from "./Icon";

type T = Pick<Dict, "remind" | "verdict">;

/** Reminder choices + push opt-in + calendar fallback for a just-saved parking spot. */
export function ReminderPanel({
  lang, verdict, spot, spotPath, temporary, t,
}: {
  lang: Locale;
  verdict: Verdict;
  spot: Spot;
  spotPath: string;
  temporary: boolean;
  t: T;
}) {
  const R = t.remind;
  const mounted = useMounted();
  const [now] = useState(() => new Date());
  const options = useMemo(() => reminderOptions(verdict, now, temporary), [verdict, now, temporary]);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked: ReminderOption | undefined = options.find((o) => o.id === pickedId) ?? recommended(options);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const mine = spotStore.use();
  const scheduled = mine?.id === spot.id ? mine.reminder : undefined;

  // `tick` re-reads support after the permission prompt changed it
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const support = useMemo(() => (mounted ? detectPush() : "unsupported"), [mounted, tick]);

  if (!verdict.canParkNow) return null;
  if (options.length === 0) return <p className="small">{R.tooSoon}</p>;
  const isTimer = options[0].mode === "timer";

  const label = (o: ReminderOption) =>
    o.mode === "timer" ? fmt(R.timerOpt, { d: formatDuration(lang, o.leadMin) }) : fmt(R.before, { n: o.leadMin });

  const calHref = (() => {
    if (!picked) return "#";
    const ev = calendarEvent(picked, R, lang, now);
    const q = new URLSearchParams({
      title: ev.title,
      start: ev.start,
      alarms: ev.alarms.join(","),
      desc: ev.description,
      lat: String(spot.lat),
      lng: String(spot.lng),
    });
    if (typeof location !== "undefined" && location.protocol === "https:") q.set("url", `${location.origin}${spotPath}`);
    return `/api/ics?${q}`;
  })();

  const turnOn = async () => {
    if (!picked) return;
    setBusy(true);
    setMessage(null);
    try {
      await ensureAnonymousSession();
      const result = await enablePush();
      track("push_permission", { result });
      setTick((n) => n + 1);
      if (result !== "ok") {
        setMessage(result === "denied" ? R.denied : R.error);
        return;
      }
      const m = buildMessage(picked, verdict, R, t.verdict, lang, now);
      const ok = await createReminders(spot.id, lang, [{ kind: picked.kind, fireAt: picked.fireAt, title: m.title, body: m.body, url: spotPath }]);
      if (!ok) {
        setMessage(R.error);
        return;
      }
      const cur = spotStore.read();
      if (cur) spotStore.write({ ...cur, reminder: { at: picked.fireAt, kind: picked.kind } });
      track("reminder_set", { kind: picked.kind, channel: "push", leadMin: picked.leadMin });
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    await cancelReminders(spot.id);
    const cur = spotStore.read();
    if (cur) spotStore.write({ ...cur, reminder: undefined });
  };

  return (
    <section className="card stack" style={{ gap: 10 }} aria-label={R.title}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h3 className="h3 row" style={{ gap: 6 }}><Icon.Clock size={16} /> {R.title}</h3>
      </div>

      {scheduled ? (
        <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
          <span className="small" role="status" style={{ color: "var(--ok)", fontWeight: 600 }}>
            ✓ {fmt(R.scheduled, { time: smartTime(lang, scheduled.at, now) })}
          </span>
          <button className="btn btn--text" onClick={turnOff}>{R.cancel}</button>
        </div>
      ) : (
        <>
          <p className="small" style={{ margin: 0 }}>{isTimer ? R.timerLine : R.leadLine}</p>
          <div className="chips" role="group" aria-label={R.title}>
            {options.map((o) => (
              <button key={o.id} className="pill" aria-pressed={o.id === picked?.id} onClick={() => setPickedId(o.id)}>
                {label(o)}
              </button>
            ))}
          </div>

          {support === "ready" && (
            <button className="btn btn--primary" style={{ height: 48, fontSize: 16 }} onClick={turnOn} disabled={busy}>
              {busy ? R.working : R.set}
            </button>
          )}
          {support === "ios-install" && (
            <div className="small" style={{ background: "var(--cream)", borderRadius: 12, padding: 12 }}>
              <strong>{R.iosTitle}</strong>
              <br />
              {R.iosBody}
            </div>
          )}
          {support === "denied" && <p className="small" style={{ margin: 0, color: "var(--warn)" }}>{R.denied}</p>}
          {support === "unsupported" && <p className="small" style={{ margin: 0 }}>{R.unsupported}</p>}
          {message && <p className="small" role="alert" style={{ margin: 0, color: "var(--warn)" }}>{message}</p>}

          <a
            className={support === "ready" ? "btn btn--soft" : "btn btn--primary"}
            style={support === "ready" ? undefined : { height: 48, fontSize: 16 }}
            href={calHref}
            onClick={() => picked && track("reminder_set", { kind: picked.kind, channel: "calendar", leadMin: picked.leadMin })}
          >
            <Icon.Clock size={16} /> {R.calendar}
          </a>
          <p className="small" style={{ margin: 0 }}>{R.calendarHint}</p>
        </>
      )}
    </section>
  );
}
