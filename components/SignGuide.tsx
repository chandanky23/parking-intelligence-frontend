"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Dict } from "@/lib/i18n/de";
import { fmt, smartTime, timeFmt, type Locale } from "@/lib/i18n/config";
import { evaluate } from "@/lib/rules/evaluate";
import { addDaysISO, berlinToDate, localParts } from "@/lib/rules/time";
import type { Regulation } from "@/lib/rules/types";
import type { Group, Visual } from "@/lib/signs/catalog";
import { profileStore } from "@/lib/client/store";
import { track } from "@/lib/client/track";
import { Icon } from "./Icon";
import { SignGraphic } from "./SignGraphic";
import { describeVerdict } from "./VerdictCard";

export interface GuideEntry {
  id: string;
  group: Group;
  code?: string;
  visual: Visual;
  name: string;
  meaning: string;
  points: string[];
  source?: string;
  example?: { regs?: Regulation[]; dynamic?: "temporary"; label: string };
}

export interface GuideSample {
  id: string;
  image: string;
  name: string;
}

type T = Pick<Dict, "signs" | "verdict" | "common">;
type Preset = "now" | "weekday" | "saturday" | "sunday" | "custom";

const GROUPS: Group[] = ["forbid", "allow", "panel", "marking", "rule"];
const EPOCH = new Date(0);

/** Next Berlin-local moment matching a preset, strictly after `from`. */
function nextMoment(from: Date, preset: "weekday" | "saturday" | "sunday"): Date {
  const spec = { weekday: { days: [1, 2, 3, 4, 5], at: "10:00" }, saturday: { days: [6], at: "15:00" }, sunday: { days: [0], at: "03:00" } }[preset];
  const today = localParts(from).date;
  for (let i = 0; i < 8; i++) {
    const date = addDaysISO(today, i);
    if (!spec.days.includes(new Date(`${date}T12:00:00Z`).getUTCDay())) continue;
    const t = berlinToDate(date, spec.at);
    if (t > from) return t;
  }
  return from;
}

function resolveRegs(e: GuideEntry, at: Date): Regulation[] | null {
  if (!e.example) return null;
  if (e.example.regs) return e.example.regs;
  if (e.example.dynamic === "temporary") {
    const today = localParts(at).date;
    return [{ kind: "no_stopping", validFrom: `${addDaysISO(today, 1)}T07:00`, validTo: `${addDaysISO(today, 2)}T18:00` }];
  }
  return null;
}

export function SignGuide({
  lang, entries, samples, t,
}: {
  lang: Locale;
  entries: GuideEntry[];
  samples: GuideSample[];
  t: T;
}) {
  const S = t.signs;
  const profile = profileStore.use();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<Group | "all">("all");
  const [preset, setPreset] = useState<Preset>("now");
  const [customValue, setCustomValue] = useState("");
  // null until the page is on the device: the clock must not be baked in at build time
  const [tick, setTick] = useState<Date | null>(null);
  const opened = useRef(new Set<string>());

  useEffect(() => {
    const first = setTimeout(() => setTick(new Date()), 0);
    const id = setInterval(() => setTick(new Date()), 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  const ready = tick !== null;
  const clock = tick ?? EPOCH;

  // The moment all examples are checked for
  const at = useMemo(() => {
    if (preset === "now") return clock;
    if (preset === "custom") {
      const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(customValue);
      return m ? berlinToDate(m[1], m[2]) : clock;
    }
    return nextMoment(clock, preset);
  }, [preset, customValue, clock]);

  const verdicts = useMemo(() => {
    if (!ready) return new Map<string, ReturnType<typeof evaluate>>();
    const out = new Map<string, ReturnType<typeof evaluate>>();
    for (const e of entries) {
      const regs = resolveRegs(e, at);
      if (regs) out.set(e.id, evaluate({ kind: "parking_sign", regulations: regs, confidence: "high" }, at, profile));
    }
    return out;
  }, [ready, entries, at, profile]);

  const q = query.trim().toLowerCase();
  const shown = entries.filter(
    (e) =>
      (group === "all" || e.group === group) &&
      (!q || `${e.name} ${e.meaning} ${e.code ?? ""}`.toLowerCase().includes(q)),
  );

  const setCustom = (v: string) => {
    setCustomValue(v);
    setPreset("custom");
  };
  const presets: [Preset, string][] = [
    ["now", S.now],
    ["weekday", S.weekday],
    ["saturday", S.saturday],
    ["sunday", S.sunday],
  ];
  const nowLocal = (() => {
    if (!ready) return "";
    const p = localParts(clock);
    return `${p.date}T${String(Math.floor(p.minutes / 60)).padStart(2, "0")}:${String(p.minutes % 60).padStart(2, "0")}`;
  })();

  return (
    <div className="stack" style={{ gap: 16 }}>
      <section className="stack" style={{ gap: 10 }} aria-labelledby="samples-h">
        <h2 id="samples-h" className="h3">{S.samplesTitle}</h2>
        <p className="small" style={{ margin: 0 }}>{S.samplesLead}</p>
        <div className="row" style={{ gap: 10, alignItems: "stretch" }}>
          {samples.map((s) => (
            <Link key={s.id} href={`/${lang}/result/demo-${s.id}`} className="card stack"
              style={{ textDecoration: "none", padding: 10, gap: 6, flex: 1, minWidth: 0 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.image} alt="" style={{ height: 84, width: "100%", objectFit: "contain" }} />
              <span className="small" style={{ color: "var(--ink)", lineHeight: 1.3 }}>{s.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="timebar" role="region" aria-label={S.timeLabel}>
        <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
          <span className="eyebrow row" style={{ gap: 6 }}><Icon.Clock size={13} /> {S.timeLabel}</span>
          <span className="small mono" aria-live="polite">
            {ready ? timeFmt(lang, at.toISOString(), true) : ""}
          </span>
        </div>
        <div className="chips" role="group" aria-label={S.timeLabel}>
          {presets.map(([id, label]) => (
            <button key={id} className="pill" aria-pressed={preset === id} onClick={() => setPreset(id)}>{label}</button>
          ))}
          <label className="pill" aria-pressed={preset === "custom"} style={{ cursor: "pointer", gap: 4 }}>
            {S.custom}
            <input
              type="datetime-local"
              aria-label={S.custom}
              value={preset === "custom" ? customValue : nowLocal}
              onChange={(e) => e.target.value && setCustom(e.target.value)}
              style={{ border: 0, background: "transparent", font: "inherit", color: "inherit", maxWidth: 170 }}
            />
          </label>
        </div>
        {(profile.residentZone || profile.ev || profile.disabledBadge) && (
          <span className="small">✓ {S.profileOn}</span>
        )}
      </div>

      <div className="stack" style={{ gap: 10 }}>
        <input
          className="input"
          type="search"
          placeholder={S.searchPh}
          aria-label={S.searchPh}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="chips" role="group" aria-label={S.filterLabel}>
          <button className="pill" aria-pressed={group === "all"} onClick={() => setGroup("all")}>{S.groups.all}</button>
          {GROUPS.map((g) => (
            <button key={g} className="pill" aria-pressed={group === g} onClick={() => setGroup(g)}>{S.groups[g]}</button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <p className="lead center">{S.noResults}</p>}

      {shown.map((e) => {
        const v = verdicts.get(e.id);
        const d = v ? describeVerdict(v, "parking_sign", lang, at, t.verdict) : null;
        return (
          <article key={e.id} id={`s-${e.id}`} className="card stack" style={{ gap: 12 }}>
            <div className="row" style={{ gap: 14, alignItems: "flex-start" }}>
              <SignGraphic visual={e.visual} size={72} title={e.name} />
              <div className="grow stack" style={{ gap: 4 }}>
                <span className="eyebrow">{e.code ? `${S.sign} ${e.code}` : S.groups[e.group]}</span>
                <h3 className="h3" style={{ fontSize: 17, lineHeight: 1.25 }}>{e.name}</h3>
                <p style={{ margin: 0, lineHeight: 1.45 }}>{e.meaning}</p>
              </div>
            </div>

            {v && d && (
              <div className={`mini v-${v.status}`}>
                <span className="mini-label">{S.example}: {e.example!.label}</span>
                <strong>{d.headline}</strong>
                {d.sub && <span>{d.sub}</span>}
                {v.canParkNow && v.nextChange && v.nextChange.at !== v.leaveBy && (
                  <span className="mini-label">
                    {fmt(t.verdict.changesAt, { time: smartTime(lang, v.nextChange.at, at) })} → {t.verdict[v.nextChange.status]}
                  </span>
                )}
              </div>
            )}

            <details onToggle={(ev) => {
              if ((ev.currentTarget as HTMLDetailsElement).open && !opened.current.has(e.id)) {
                opened.current.add(e.id);
                track("sign_opened", { id: e.id });
              }
            }}>
              <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>{S.more}</summary>
              <ul className="list" style={{ margin: "10px 0 0" }}>
                {e.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
              {e.source && <p className="small mono" style={{ margin: "10px 0 0" }}>{S.source}: {e.source}</p>}
            </details>
          </article>
        );
      })}

      <p className="small" style={{ margin: "4px 4px 0" }}>{S.disclaimer}</p>
    </div>
  );
}
