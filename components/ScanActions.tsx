"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { pending } from "@/lib/client/store";
import { Icon } from "./Icon";

interface Props {
  lang: string;
  scan: { title: string; sub: string };
  map: { title: string; sub: string };
  upload: string;
  guide: string;
  mine: string;
}

/** Home: the two things you do most (scan, map) as big buttons; the rest as one quiet row of small tools. */
export function ScanActions({ lang, scan, map, upload, guide, mine }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <Link href={`/${lang}/scan`} className="action action--primary" prefetch>
        <span className="action-ic"><Icon.Camera size={26} /></span>
        <span className="grow"><b>{scan.title}</b><small>{scan.sub}</small></span>
        <Icon.Chevron size={18} />
      </Link>
      <Link href={`/${lang}/nearby`} className="action" prefetch>
        <span className="action-ic action-ic--map"><Icon.Map size={26} /></span>
        <span className="grow"><b>{map.title}</b><small>{map.sub}</small></span>
        <Icon.Chevron size={18} />
      </Link>
      <div className="tools">
        <button className="tool" onClick={() => input.current?.click()}><Icon.Upload size={20} />{upload}</button>
        <Link href={`/${lang}/signs`} className="tool"><Icon.Book size={20} />{guide}</Link>
        <Link href={`/${lang}/places`} className="tool"><span aria-hidden style={{ fontSize: 20, lineHeight: "20px" }}>★</span>{mine}</Link>
      </div>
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
