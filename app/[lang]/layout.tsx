import type { Metadata, Viewport } from "next";
import { Barlow, Geist, Geist_Mono } from "next/font/google";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { LOCALES } from "@/lib/i18n/config";
import { ClientBoot } from "@/components/ClientBoot";
import { ThemeSync } from "@/components/ThemeSync";
import { THEME_BOOT } from "@/lib/client/theme";
import "../globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
// road-sign lettering for the driving screen
const road = Barlow({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--font-road", display: "swap" });

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return {
    title: { default: t.meta.title, template: `%s · ${t.common.appName}` },
    description: t.meta.description,
    applicationName: t.common.appName,
    appleWebApp: { capable: true, title: "Parken", statusBarStyle: "default" },
    alternates: { languages: { de: "/de", en: "/en" } },
    openGraph: { title: t.meta.title, description: t.meta.description, type: "website", locale: lang === "de" ? "de_DE" : "en_GB" },
  };
}

export const viewport: Viewport = {
  // theme-color is set by lib/client/theme.ts (one tag that follows the chosen theme, not the phone's setting)
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  const t = await getDictionary(lang);
  return (
    <html lang={lang} className={`${sans.variable} ${mono.variable} ${road.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} /></head>
      <body>
        {children}
        <ClientBoot consent={t.consent} />
        <ThemeSync />
      </body>
    </html>
  );
}
