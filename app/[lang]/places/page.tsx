import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { PLACES } from "@/lib/content/places";
import { PlacesView } from "@/components/PlacesView";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = { title: "My places", robots: { index: false } };

export default async function PlacesPage({ params }: PageProps<"/[lang]/places">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  const l = lang as Locale;
  return (
    <main className="app stack" style={{ gap: 14 }}>
      <header className="topbar">
        <Link href={`/${lang}`} className="btn btn--icon" aria-label={t.common.back}><Icon.Home size={18} /></Link>
        <h1 className="eyebrow">{PLACES[l].mine}</h1>
        <span style={{ width: 40 }} />
      </header>
      <PlacesView lang={l} />
    </main>
  );
}
