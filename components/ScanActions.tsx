"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { pending } from "@/lib/client/store";
import { Icon } from "./Icon";

/** Primary CTAs on Home. Upload hands the file to /scan in memory (no re-encoding round trip). */
export function ScanActions({ lang, scan, upload }: { lang: string; scan: string; upload: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <Link href={`/${lang}/scan`} className="btn btn--primary" prefetch>
        <Icon.Camera size={22} /> {scan}
      </Link>
      <button className="btn btn--ghost" onClick={() => input.current?.click()}>
        <Icon.Upload size={18} /> {upload}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          pending.set(f);
          router.push(`/${lang}/scan?from=upload`);
        }}
      />
    </div>
  );
}
