import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { CATALOG } from "@/lib/signs/catalog";
import { SAMPLES } from "@/lib/demo";
import { SignGuide, type GuideEntry } from "@/components/SignGuide";
import { LangSwitch } from "@/components/Chrome";
import { Icon } from "@/components/Icon";

export async function generateMetadata({ params }: PageProps<"/[lang]/signs">): Promise<Metadata> {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return { title: t.signs.title, description: t.signs.lead };
}

export default async function SignsPage({ params }: PageProps<"/[lang]/signs">) {
  const { lang } = await params;
  const l = lang as Locale;
  const t = await getDictionary(lang);

  // Resolve to the page language on the server so only one language is shipped to the client.
  const entries: GuideEntry[] = CATALOG.map((e) => ({
    id: e.id,
    group: e.group,
    code: e.code,
    visual: e.visual,
    name: e.name[l],
    meaning: e.meaning[l],
    points: e.points[l],
    source: e.source,
    example: e.example
      ? { regs: "regs" in e.example ? e.example.regs : undefined, dynamic: "dynamic" in e.example ? e.example.dynamic : undefined, label: e.example.label[l] }
      : undefined,
  }));
  const samples = SAMPLES.map((s) => ({ id: s.id, image: s.image, name: t.demo.samples[s.id] }));

  return (
    <main className="app stack" style={{ gap: 14 }}>
      <header className="topbar">
        <Link href={`/${lang}`} className="btn btn--icon" aria-label={t.common.back}><Icon.Back size={18} /></Link>
        <h1 className="h3">{t.signs.title}</h1>
        <LangSwitch lang={l} />
      </header>
      <p className="lead">{t.signs.lead}</p>
      <SignGuide lang={l} entries={entries} samples={samples} t={{ signs: t.signs, verdict: t.verdict, common: t.common }} />
    </main>
  );
}
