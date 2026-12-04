import type { Dict } from "@/lib/i18n/de";
import { fmt, formatDuration, smartTime, type Locale } from "@/lib/i18n/config";
import type { ReadingKind, Requirement, Verdict } from "@/lib/rules/types";
import { Icon } from "./Icon";
import { DiscHelper } from "./DiscHelper";

export const duration = formatDuration;

export function requirementLabel(r: Requirement, t: Dict["req"], lang: Locale): string {
  switch (r.type) {
    case "ticket":
      return t.ticket;
    case "parking_disc":
      return r.minutes ? fmt(t.parking_disc_min, { h: duration(lang, r.minutes) }) : t.parking_disc;
    case "max_stay":
      return fmt(t.max_stay, { h: duration(lang, r.minutes) });
    case "resident_permit":
      return r.zone ? fmt(t.resident_permit_zone, { zone: r.zone }) : t.resident_permit;
    case "short_stop_only":
      return t.short_stop_only;
  }
}

const ICONS = {
  allowed: Icon.Check,
  allowed_conditions: Icon.Clock,
  not_allowed: Icon.Block,
  residents_only: Icon.Home,
  unclear: Icon.Question,
} as const;

const parkable = (s: string) => s === "allowed" || s === "allowed_conditions";

/** Headline and sub line shown for a verdict (shared by the result screen and the sign guide). */
export function describeVerdict(
  v: Verdict,
  kind: ReadingKind,
  lang: Locale,
  now: Date,
  T: Dict["verdict"],
): { headline: string; sub: string | null } {
  const time = (iso: string) => smartTime(lang, iso, now);
  let headline: string = T[v.status];
  let sub: string | null = null;

  if (kind === "not_a_sign") {
    headline = T.notASign;
    sub = T.notASignSub;
  } else if (kind === "other_traffic_sign") {
    headline = T.otherSign;
    sub = T.otherSignSub;
  } else if (v.status === "unclear") {
    sub = T.unclearSub;
  } else if (v.canParkNow) {
    sub = v.leaveBy ? fmt(T.until, { time: time(v.leaveBy) }) : T.noLimit;
  } else if (v.nextChange && parkable(v.nextChange.status)) {
    sub = fmt(T.allowedFrom, { time: time(v.nextChange.at) });
  }
  return { headline, sub };
}

export function VerdictCard({
  v, kind, lang, now, t,
}: {
  v: Verdict;
  kind: ReadingKind;
  lang: Locale;
  now: Date;
  t: Pick<Dict, "verdict" | "req">;
}) {
  const T = t.verdict;
  const time = (iso: string) => smartTime(lang, iso, now);
  const { headline, sub } = describeVerdict(v, kind, lang, now, T);

  const Badge = ICONS[v.status];
  return (
    <section className={`verdict v-${v.status}`} aria-live="polite">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="badge"><Badge size={22} /></span>
        {v.personalised && (
          <span className="pill req"><Icon.Sparkle size={12} /> {T.personal}</span>
        )}
      </div>
      <h1 className="headline">{headline}</h1>
      {sub && <p className="sub">{sub}</p>}
      {v.requirements.length > 0 && (
        <div className="chips">
          {v.requirements.map((r) => (
            <span key={r.type} className="pill req">{requirementLabel(r, t.req, lang)}</span>
          ))}
        </div>
      )}
      {v.discTime && (
        <p className="row" style={{ margin: 0, fontWeight: 600 }}>
          <Icon.Clock size={16} /> {fmt(T.setDisc, { time: smartTime(lang, v.discTime, now) })}
        </p>
      )}
      {v.discTime && <DiscHelper lang={lang} time={v.discTime} source="result" />}
      {v.canParkNow && v.nextChange && v.leaveBy !== v.nextChange.at && (
        <p className="small" style={{ margin: 0, color: "inherit", opacity: 0.85 }}>
          {fmt(T.changesAt, { time: time(v.nextChange.at) })} → {T[v.nextChange.status]}
        </p>
      )}
      {v.zoneUnknown && <p className="small" style={{ margin: 0, color: "inherit" }}>{T.zoneUnknown}</p>}
    </section>
  );
}
