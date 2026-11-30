import Link from "next/link";
import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { SAMPLES } from "@/lib/demo";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = { title: "Demo" };

export default async function DemoPage({ params }: PageProps<"/[lang]/demo">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return (
    <main className="app stack" style={{ gap: 16 }}>
      <header className="topbar">
        <Link href={`/${lang}`} className="btn btn--icon" aria-label={t.common.back}><Icon.Back size={18} /></Link>
        <span className="eyebrow">{t.demo.title}</span>
        <span style={{ width: 40 }} />
      </header>
      <p className="lead">{t.demo.lead}</p>
      <div className="stack">
        {SAMPLES.map((s) => (
          <Link key={s.id} href={`/${lang}/result/demo-${s.id}`} className="card row" style={{ gap: 14, textDecoration: "none" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.image} alt="" width={64} height={96} style={{ width: 64, height: 96, objectFit: "contain", flex: "none" }} />
            <span className="grow h3">{t.demo.samples[s.id]}</span>
            <span style={{ transform: "rotate(180deg)", display: "inline-flex" }}><Icon.Back size={16} /></span>
          </Link>
        ))}
      </div>
    </main>
  );
}
