import type { Metadata } from "next";
import { Suspense } from "react";
import { lang as rootLang } from "next/root-params";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { ResultView } from "@/components/ResultView";

export const metadata: Metadata = { title: "Result", robots: { index: false } };

/** Static shell per language; the scan id is read on the client (useParams), so nothing blocks rendering. */
export default async function ResultPage() {
  const lang = await rootLang();
  const t = await getDictionary(lang);
  return (
    <Suspense fallback={<main className="app"><div className="skeleton" style={{ height: 180, marginTop: 56 }} /></main>}>
      <ResultView
        lang={lang as Locale}
        t={{ verdict: t.verdict, req: t.req, result: t.result, park: t.park, remind: t.remind, install: t.install, common: t.common }}
      />
    </Suspense>
  );
}
