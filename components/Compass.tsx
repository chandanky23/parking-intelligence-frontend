"use client";
import { useEffect, useState, type RefObject } from "react";
import type { Map as MLMap } from "maplibre-gl";
import { cardinal } from "@/lib/drive/compass";

/** The needle shows where north is on the turned map; the letters say which way is up. */
export function Compass({ map, lang, label, onClick }: { map: RefObject<MLMap | null>; lang: "de" | "en"; label: string; onClick: () => void }) {
  const [deg, setDeg] = useState(0);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const on = () => setDeg(Math.round(m.getBearing()));
    on();
    m.on("rotate", on);
    return () => { m.off("rotate", on); };
  }, [map]);
  return (
    <button type="button" className="compass" aria-label={`${label}: ${cardinal(deg, lang)}`} onClick={onClick}>
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden style={{ transform: `rotate(${-deg}deg)` }}>
        <path d="M12 2l4 10H8z" fill="#e11d48" /><path d="M12 22l-4-10h8z" fill="#94a3b8" />
      </svg>
      <b>{cardinal(deg, lang)}</b>
    </button>
  );
}
