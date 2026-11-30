import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { privacy } from "@/lib/i18n/legal";
import type { Locale } from "@/lib/i18n/config";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = { title: "Datenschutz / Privacy" };

export default async function PrivacyPage({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return <InfoPage lang={lang} title={t.common.privacy} back={t.common.back} sections={privacy[lang as Locale]} />;
}
