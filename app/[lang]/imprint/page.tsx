import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { imprint } from "@/lib/i18n/legal";
import type { Locale } from "@/lib/i18n/config";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = { title: "Impressum / Imprint" };

export default async function ImprintPage({ params }: PageProps<"/[lang]/imprint">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return <InfoPage lang={lang} title={t.common.imprint} back={t.common.back} sections={imprint[lang as Locale]} />;
}
