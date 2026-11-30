import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { SpotView } from "@/components/SpotView";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = { title: "Spot", robots: { index: false } };

export default async function SpotPage({ params }: PageProps<"/[lang]/spot">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return (
    <main className="app stack" style={{ gap: 14 }}>
      <header className="topbar">
        <Link href={`/${lang}`} className="btn btn--icon" aria-label={t.common.back}><Icon.Home size={18} /></Link>
        <span className="eyebrow">{t.common.appName}</span>
        <span style={{ width: 40 }} />
      </header>
      <Suspense fallback={<div className="skeleton" style={{ height: 200 }} />}>
        <SpotView lang={lang as Locale} t={t.spot} home={t.home.scan} />
      </Suspense>
    </main>
  );
}
