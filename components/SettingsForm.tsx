"use client";
import { useState, useSyncExternalStore } from "react";
import type { Dict } from "@/lib/i18n/de";
import type { Locale } from "@/lib/i18n/config";
import type { DriverProfile, VehicleType } from "@/lib/rules/types";
import { consentStore, profileStore, spotStore } from "@/lib/client/store";
import { historyStore } from "@/lib/client/history";
import { placesStore } from "@/lib/client/places";
import { deleteProof, listProofs } from "@/lib/client/proof";
import { safeSession } from "@/lib/client/safe-storage";
import { saveMe } from "@/lib/client/api";
import { track } from "@/lib/client/track";
import { browserClient } from "@/lib/supabase/browser";
import { OPEN_CONSENT } from "./ClientBoot";
import { InstallHelp } from "./InstallHelp";
import { readPref, setPref, subscribePref, type ThemePref } from "@/lib/client/theme";

const VEHICLES: VehicleType[] = ["car", "camper", "motorcycle", "truck", "bus", "trailer"];

export function SettingsForm({ lang, t, install }: { lang: Locale; t: Dict["settings"]; install: Dict["install"] }) {
  const profile = profileStore.use();
  const [toast, setToast] = useState<string | null>(null);
  const theme = useSyncExternalStore(subscribePref, readPref, () => "system" as ThemePref);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1800);
  };

  const update = (patch: Partial<DriverProfile>) => {
    const next = { ...profileStore.read(), ...patch };
    if (!next.residentZone) delete next.residentZone;
    profileStore.write(next);
    track("profile_updated", { fields: Object.keys(patch) as ("residentZone" | "ev" | "disabledBadge" | "vehicle")[] });
    void saveMe({ profile: { ...next, locale: lang } });
    flash(t.saved);
  };

  const deleteAll = async () => {
    if (!confirm(t.deleteConfirm)) return;
    await fetch("/api/me", { method: "DELETE", credentials: "include" }).catch(() => null);
    await browserClient()?.auth.signOut().catch(() => {});
    profileStore.write(null);
    spotStore.write(null);
    historyStore.write(null);
    placesStore.write(null);
    await listProofs().then((all) => Promise.all(all.map((p) => deleteProof(p.id)))).catch(() => {});
    consentStore.write(null);
    safeSession.clear();
    flash(t.deleted);
    setTimeout(() => location.reload(), 900);
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <section className="card stack">
        <div>
          <h2 className="h3">{t.profile}</h2>
          <p className="small" style={{ margin: "4px 0 0" }}>{t.profileLead}</p>
        </div>
        <div className="field">
          <label htmlFor="zone">{t.residentZone}</label>
          <input
            id="zone"
            className="input"
            inputMode="numeric"
            maxLength={20}
            placeholder={t.residentZonePh}
            defaultValue={profile.residentZone ?? ""}
            key={profile.residentZone ?? "none"}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v !== (profile.residentZone ?? "")) update({ residentZone: v || undefined });
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="vehicle">{t.vehicle}</label>
          <select
            id="vehicle"
            className="select"
            value={profile.vehicle ?? "car"}
            onChange={(e) => update({ vehicle: e.target.value as VehicleType })}
          >
            {VEHICLES.map((v) => (
              <option key={v} value={v}>{t.vehicles[v]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="toggle">
            <input type="checkbox" checked={!!profile.ev} onChange={(e) => update({ ev: e.target.checked })} />
            <span>{t.ev}</span>
          </label>
          <label className="toggle">
            <input type="checkbox" checked={!!profile.disabledBadge} onChange={(e) => update({ disabledBadge: e.target.checked })} />
            <span>{t.disabled}</span>
          </label>
        </div>
      </section>

      <section className="card stack">
        <h2 className="h3">{t.theme}</h2>
        <div className="chips" role="group" aria-label={t.theme}>
          {(["system", "light", "dark"] as const).map((p) => (
            <button key={p} type="button" className="pill" aria-pressed={theme === p} onClick={() => setPref(p)}>
              {p === "system" ? t.themeSystem : p === "light" ? t.themeLight : t.themeDark}
            </button>
          ))}
        </div>
      </section>

      <InstallHelp t={install} />

      <section className="card stack">
        <h2 className="h3">{t.privacy}</h2>
        <button className="btn btn--soft" onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT))}>{t.editConsent}</button>
        <a className="btn btn--soft" href="/api/me" download>⤓ Export (JSON)</a>
        <button className="btn btn--text" style={{ color: "var(--bad)" }} onClick={deleteAll}>{t.deleteData}</button>
      </section>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
