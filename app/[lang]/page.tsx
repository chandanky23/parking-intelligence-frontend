import Link from "next/link";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { Icon } from "@/components/Icon";
import { LangSwitch } from "@/components/Chrome";
import { ScanActions } from "@/components/ScanActions";
import { ActiveSpot } from "@/components/ActiveSpot";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  const l = lang as Locale;

  return (
    <main className="app">
      <header className="topbar">
        <span className="wordmark">
          <span className="mark">P</span>
          {t.common.appName.split(" ")[0]}
          <span className="city">{t.common.city}</span>
        </span>
        <nav className="row">
          <Link href={`/${lang}/about`} className="btn btn--icon" aria-label={t.common.about}>
            <Icon.Question size={16} />
          </Link>
          <Link href={`/${lang}/settings`} className="btn btn--icon" aria-label={t.common.settings}>
            <Icon.Settings size={16} />
          </Link>
          <LangSwitch lang={l} />
        </nav>
      </header>

      <section className="stack" style={{ gap: 16, padding: "36px 0 24px" }}>
        <div className="eyebrow">{t.home.eyebrow} · {t.common.beta}</div>
        <h1 className="h1">
          {t.home.title1}
          <br />
          <span style={{ color: "var(--muted)" }}>{t.home.title2}</span>
        </h1>
        <p className="lead" style={{ maxWidth: 340 }}>{t.home.lead}</p>
      </section>

      <section aria-label={t.home.exampleLabel} className="row" style={{ gap: 14, alignItems: "stretch", marginBottom: 24 }}>
        <div className="card" style={{ padding: 10, transform: "rotate(-3deg)", flex: "none" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/demo/disc-2h.png" alt="" width={56} height={127} style={{ width: 56, height: "auto" }} />
        </div>
        <div className="verdict v-allowed_conditions grow" style={{ padding: 16, gap: 6, justifyContent: "center" }}>
          <span className="eyebrow">{t.home.exampleLabel}</span>
          <strong style={{ fontSize: 17 }}>{t.home.exampleTitle}</strong>
          <span className="small" style={{ color: "inherit" }}>{t.home.exampleSub}</span>
        </div>
      </section>

      <div className="stack mt-auto" style={{ gap: 12 }}>
        <ActiveSpot lang={l} title={t.home.mySpots} until={t.home.spotUntil} />
        <ScanActions lang={lang} scan={t.home.scan} upload={t.home.upload} />
        <Link href={`/${lang}/nearby`} className="card row" style={{ textDecoration: "none", gap: 12, padding: 14 }}>
          <span className="btn btn--icon" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            <Icon.Map size={18} />
          </span>
          <span className="grow">
            <span className="h3">{t.home.nearbyTitle}</span>
            <br />
            <span className="small">{t.home.nearbySub}</span>
          </span>
          <span style={{ transform: "rotate(180deg)", display: "inline-flex" }}><Icon.Back size={16} /></span>
        </Link>
        <Link href={`/${lang}/signs`} className="card row" style={{ textDecoration: "none", gap: 12, padding: 14 }}>
          <span className="btn btn--icon" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            <Icon.Book size={18} />
          </span>
          <span className="grow">
            <span className="h3">{t.signs.linkTitle}</span>
            <br />
            <span className="small">{t.signs.linkSub}</span>
          </span>
          <span style={{ transform: "rotate(180deg)", display: "inline-flex" }}><Icon.Back size={16} /></span>
        </Link>
      </div>

      <footer className="row small" style={{ justifyContent: "space-between", marginTop: 16, flexWrap: "wrap" }}>
        <span className="mono" style={{ fontSize: 11 }}>{t.common.aiNote}</span>
        <span className="row" style={{ gap: 12 }}>
          <Link href={`/${lang}/privacy`}>{t.common.privacy}</Link>
          <Link href={`/${lang}/imprint`}>{t.common.imprint}</Link>
        </span>
      </footer>
    </main>
  );
}
