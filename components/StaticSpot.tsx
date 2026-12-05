"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import type { Map as MLMap } from "maplibre-gl";
import { isDarkNow } from "@/lib/client/theme";
import { STYLE_DARK, STYLE_LIGHT, liftDarkBase } from "@/lib/client/map-style";

/** A picture of where the car is. It cannot be dragged or zoomed, so a stray finger never loses the spot; a tap opens the walking map. */
export function StaticSpot({ lat, lng, label, onOpen }: { lat: number; lng: number; label: string; onOpen: () => void }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let off = false, map: MLMap | undefined;
    (async () => {
      const ml = await import("maplibre-gl");
      if (off || !box.current) return;
      ml.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      const dark = isDarkNow();
      map = new ml.Map({ container: box.current, style: dark ? STYLE_DARK : STYLE_LIGHT, center: [lng, lat], zoom: 16, interactive: false, attributionControl: false, pixelRatio: Math.min(window.devicePixelRatio || 1, 2) });
      const el = document.createElement("div");
      el.className = "car-pin";
      el.textContent = "🚗";
      new ml.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
      map.on("load", () => { if (dark && map) liftDarkBase(map); });
    })();
    return () => { off = true; map?.remove(); };
  }, [lat, lng]);

  return (
    <div className="spot-still">
      <div ref={box} className="spot-still-map" aria-hidden />
      <button type="button" className="spot-still-hit" aria-label={label} onClick={onOpen} />
    </div>
  );
}
