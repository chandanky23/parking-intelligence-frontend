import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { SettingsForm } from "@/components/SettingsForm";
import { LangSwitch } from "@/components/Chrome";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ params }: PageProps<"/[lang]/settings">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return (
    <main className="app stack" style={{ gap: 16 }}>
      <header className="topbar">
        <Link href={`/${lang}`} className="btn btn--icon" aria-label={t.common.back}><Icon.Back size={18} /></Link>
        <h1 className="h3">{t.settings.title}</h1>
        <LangSwitch lang={lang as Locale} />
      </header>
      <SettingsForm lang={lang as Locale} t={t.settings} install={t.install} />
      <nav className="row small" style={{ justifyContent: "center", gap: 16 }}>
        <Link href={`/${lang}/about`}>{t.common.about}</Link>
        <Link href={`/${lang}/privacy`}>{t.common.privacy}</Link>
        <Link href={`/${lang}/imprint`}>{t.common.imprint}</Link>
      </nav>
    </main>
  );
}
