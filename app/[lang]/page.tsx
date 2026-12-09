import Link from "next/link";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { Icon } from "@/components/Icon";
import { LangSwitch, ShareApp } from "@/components/Chrome";
import { PLACES } from "@/lib/content/places";
import { ScanActions } from "@/components/ScanActions";
import { Splash } from "@/components/Splash";
import { ActiveSpot } from "@/components/ActiveSpot";
import { HolidayBanner } from "@/components/HolidayBanner";
import { SavedPlaces } from "@/components/SavedPlaces";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  const l = lang as Locale;

  return (
    <main className="app">
      <Splash t={t.splash} appName={t.common.appName} />
      <header className="topbar">
        <span className="wordmark">
          <span className="mark">P</span>
          {t.common.appName.split(" ")[0]}
          <span className="city">{t.common.city}</span>
        </span>
        <nav className="row">
          <ShareApp lang={l} title={t.common.appName} />
          <Link href={`/${lang}/settings`} className="btn btn--icon" aria-label={t.common.settings}>
            <Icon.Settings size={16} />
          </Link>
          <LangSwitch lang={l} />
        </nav>
      </header>

      <section className="stack" style={{ gap: 12, padding: "24px 0 22px" }}>
        <div className="eyebrow">{t.home.eyebrow} · {t.common.beta}</div>
        <h1 className="h1">
          {t.home.title1}
          <br />
          <span style={{ color: "var(--muted)" }}>{t.home.title2}</span>
        </h1>
        <p className="lead" style={{ maxWidth: 340 }}>{t.home.lead}</p>
      </section>

      <div className="stack" style={{ gap: 12 }}>
        <HolidayBanner lang={l} />
        <ActiveSpot lang={l} title={t.home.mySpots} until={t.home.spotUntil} />
        <ScanActions
          lang={lang}
          scan={{ title: t.home.scan, sub: t.home.scanSub }}
          map={{ title: t.home.nearbyTitle, sub: t.home.nearbySub }}
          upload={t.home.upload}
          guide={t.signs.linkTitle}
          mine={PLACES[l].mine}
        />
        <SavedPlaces lang={l} />
      </div>

      <footer className="row small mt-auto" style={{ justifyContent: "space-between", paddingTop: 24, flexWrap: "wrap" }}>
        <span className="mono" style={{ fontSize: 11 }}>{t.common.aiNote}</span>
        <span className="row" style={{ gap: 12 }}>
          <Link href={`/${lang}/about`}>{t.common.about}</Link>
          <Link href={`/${lang}/privacy`}>{t.common.privacy}</Link>
          <Link href={`/${lang}/imprint`}>{t.common.imprint}</Link>
        </span>
      </footer>
    </main>
  );
}
