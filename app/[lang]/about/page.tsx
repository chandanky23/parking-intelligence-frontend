import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { InfoPage } from "@/components/InfoPage";

export const metadata: Metadata = { title: "About" };

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return <InfoPage lang={lang} title={t.about.title} back={t.common.back} sections={[{ p: t.about.body }]} />;
}
