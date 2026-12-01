import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { NearbyMap } from "@/components/NearbyMap";

export const metadata: Metadata = { title: "Parking map" };

export default async function NearbyPage({ params }: PageProps<"/[lang]/nearby">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return <NearbyMap lang={lang as Locale} t={t.nearby} tv={{ verdict: t.verdict, req: t.req, park: t.park, remind: t.remind, install: t.install }} back={t.common.back} />;
}
