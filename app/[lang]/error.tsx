"use client";
import { usePathname } from "next/navigation";

const TEXT = {
  de: { title: "Da ist etwas schiefgelaufen", body: "Bitte lade neu. Wenn es wieder passiert, schick uns einen Screenshot dieser Seite.", reload: "Neu laden", home: "Zur Startseite" },
  en: { title: "Something went wrong", body: "Please reload. If it happens again, send us a screenshot of this page.", reload: "Reload", home: "Back to home" },
} as const;

/** Instead of a blank crash screen: a way out, and the error text so a screenshot tells us what broke. Nothing is sent anywhere. */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  const lang = usePathname().startsWith("/en") ? "en" : "de";
  const c = TEXT[lang];
  return (
    <main className="app">
      <div className="stack" style={{ gap: 12, paddingTop: 48 }}>
        <h1 className="h1">{c.title}</h1>
        <p className="lead">{c.body}</p>
        <p className="small mono" style={{ wordBreak: "break-word" }}>{String(error?.message ?? error).slice(0, 300)}</p>
        <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>{c.reload}</button>
        <a className="btn btn--text" href={`/${lang}`}>{c.home}</a>
      </div>
    </main>
  );
}
