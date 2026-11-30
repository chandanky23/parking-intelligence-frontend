import Link from "next/link";
import { Icon } from "./Icon";

export function InfoPage({
  lang, title, back, sections,
}: {
  lang: string;
  title: string;
  back: string;
  sections: { h?: string; p: readonly string[] }[];
}) {
  return (
    <main className="app stack" style={{ gap: 16 }}>
      <header className="topbar">
        <Link href={`/${lang}`} className="btn btn--icon" aria-label={back}><Icon.Back size={18} /></Link>
        <span style={{ width: 40 }} />
      </header>
      <h1 className="h2">{title}</h1>
      {sections.map((s, i) => (
        <section key={i} className="stack" style={{ gap: 6 }}>
          {s.h && <h2 className="h3">{s.h}</h2>}
          {s.p.map((p, j) => (
            <p key={j} style={{ margin: 0, lineHeight: 1.55, color: "var(--ink-2)" }}>{p}</p>
          ))}
        </section>
      ))}
    </main>
  );
}
