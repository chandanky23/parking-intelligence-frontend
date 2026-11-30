"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
