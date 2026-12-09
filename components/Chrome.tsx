"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { LOCALE_COOKIE, LOCALES, type Locale } from "@/lib/i18n/config";
import { Icon } from "./Icon";

export function LangSwitch({ lang }: { lang: Locale }) {
  const path = usePathname();
  const rest = path.replace(/^\/(de|en)(?=\/|$)/, "");
  return (
    <div className="seg" role="group" aria-label="Language">
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={`/${l}${rest}`}
          aria-current={l === lang}
          replace
          onClick={() => (document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`)}
        >
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}

/** Back button that returns to the previous page when possible, else to a fallback. */
export function BackButton({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  return (
    <button
      className="btn btn--icon"
      aria-label={label}
      onClick={() => (history.length > 1 ? router.back() : router.push(href))}
    >
      <Icon.Back size={18} />
    </button>
  );
}

const SHARE = {
  de: { label: "App teilen", text: "Parken in Berlin: Straßenparken auf der Karte und beim Fahren", copied: "Link kopiert" },
  en: { label: "Share the app", text: "Parking in Berlin: street parking on the map and while you drive", copied: "Link copied" },
} as const;

/** Send the app's web address to someone: the phone's share sheet, else copy the link. */
export function ShareApp({ lang, title }: { lang: Locale; title: string }) {
  const c = SHARE[lang];
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/${lang}`;
    try {
      if (navigator.share) return await navigator.share({ title, text: c.text, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {} // the driver closed the share sheet
  };
  return (
    <>
      <button type="button" className="btn btn--icon" aria-label={c.label} onClick={() => void share()}><Icon.Share size={16} /></button>
      {copied && <span className="toast" role="status">{c.copied}</span>}
    </>
  );
}
