import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import { Scanner } from "@/components/Scanner";

export const metadata: Metadata = { title: "Scan" };

export default async function ScanPage({ params }: PageProps<"/[lang]/scan">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return <Scanner lang={lang as Locale} t={{ scan: t.scan, errors: t.errors, common: t.common }} />;
}
