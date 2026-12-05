"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import { fmt, type Locale } from "@/lib/i18n/config";
import { WALK } from "@/lib/content/walk";
import { isDarkNow } from "@/lib/client/theme";
import { STYLE_DARK, STYLE_LIGHT, liftDarkBase } from "@/lib/client/map-style";
import { formatKm, formatMin, progress, type Route } from "@/lib/drive/route";
import { distanceM } from "@/lib/osm/geo";
import { Icon } from "./Icon";

type State = { kind: "finding" } | { kind: "noLoc" } | { kind: "here" } | { kind: "route"; m: number; s: number } | { kind: "line"; m: number };

/** Our own full-screen walking map back to the parked car: route from where you are, distance left, and a button back to both. */
export function WalkBack({ lang, lat, lng, onClose }: { lang: Locale; lat: number; lng: number; onClose: () => void }) {
  const c = WALK[lang];
  const box = useRef<HTMLDivElement>(null);
  const showBoth = useRef<() => void>(() => {});
  const [state, setState] = useState<State>({ kind: "finding" });

  useEffect(() => {
    let off = false, map: MLMap | undefined, watch: number | undefined;
    let route: Route | null = null, asked = 0;
    let pos: { lat: number; lng: number } | null = null;

    const draw = () => {
      if (!map?.getSource("walk") || !pos) return;
      (map.getSource("walk") as GeoJSONSource).setData({ type: "FeatureCollection", features: route ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route.coords } }] : [] });
      (map.getSource("me") as GeoJSONSource).setData({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [pos.lng, pos.lat] } });
    };
    // both you and the car in view; before we know where you are, the car
    const fit = () => {
      if (!map) return;
      if (!pos) return void map.easeTo({ center: [lng, lat], zoom: 16, duration: 0 });
      map.fitBounds([[Math.min(lng, pos.lng), Math.min(lat, pos.lat)], [Math.max(lng, pos.lng), Math.max(lat, pos.lat)]], { padding: { top: 100, bottom: 60, left: 50, right: 50 }, maxZoom: 18, duration: 0 });
    };
    showBoth.current = fit;
    const show = () => {
      if (off || !pos) return;
      const straight = distanceM(pos.lat, pos.lng, lat, lng);
      if (straight < 20) return setState({ kind: "here" });
      // no route yet, or we are away from it (a position jump, a shortcut): never measure along a route we are not on
      const p = route ? progress(route, pos.lat, pos.lng) : null;
      if (!p || p.off > 40) return setState({ kind: "line", m: straight });
      setState({ kind: "route", m: p.remainingM, s: p.remainingS });
    };
    const fetchRoute = async () => {
      if (!pos || Date.now() - asked < 20_000) return;
      asked = Date.now();
      try {
        const r = await fetch(`/api/route?mode=foot&from=${pos.lat.toFixed(6)},${pos.lng.toFixed(6)}&to=${lat.toFixed(6)},${lng.toFixed(6)}`);
        if (r.ok) route = ((await r.json()) as { route: Route }).route;
      } catch {} // keep the straight-line distance
      if (off) return;
      draw();
      show();
    };

    (async () => {
      const ml = await import("maplibre-gl");
      if (off || !box.current) return;
      ml.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      const dark = isDarkNow();
      map = new ml.Map({ container: box.current, style: dark ? STYLE_DARK : STYLE_LIGHT, center: [lng, lat], zoom: 16, attributionControl: false, dragRotate: false, pitchWithRotate: false, pixelRatio: Math.min(window.devicePixelRatio || 1, 2) });
      const el = document.createElement("div");
      el.className = "car-pin";
      el.textContent = "🚗";
      new ml.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
      map.on("load", () => {
        const m = map!;
        if (dark) liftDarkBase(m);
        const empty = { type: "FeatureCollection" as const, features: [] };
        m.addSource("walk", { type: "geojson", data: empty });
        m.addSource("me", { type: "geojson", data: empty });
        m.addLayer({ id: "walk", type: "line", source: "walk", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#2563eb", "line-width": 5, "line-dasharray": [0.2, 1.6] } });
        m.addLayer({ id: "me", type: "circle", source: "me", paint: { "circle-radius": 8, "circle-color": "#2563eb", "circle-stroke-color": "#fff", "circle-stroke-width": 3 } });
        draw();
        fit();
      });
      if (!navigator.geolocation) return setState({ kind: "noLoc" });
      watch = navigator.geolocation.watchPosition(
        (p) => {
          const first = !pos;
          pos = { lat: p.coords.latitude, lng: p.coords.longitude };
          draw();
          if (first) fit();
          show();
          if (!route || progress(route, pos.lat, pos.lng).off > 40) void fetchRoute();
        },
        () => { if (!pos && !off) setState({ kind: "noLoc" }); },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 20_000 },
      );
    })();
    return () => {
      off = true;
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      map?.remove();
    };
  }, [lat, lng]);

  return (
    <div className="walk-full" role="dialog" aria-modal="true" aria-label={c.start}>
      <div ref={box} className="walk-map" />
      <button type="button" className="btn btn--icon map-btn walk-close" aria-label={c.close} onClick={onClose}><Icon.Close size={18} /></button>
      <div className="walk-bar">
        <strong role="status">
          {state.kind === "finding" ? c.finding
            : state.kind === "noLoc" ? c.noLoc
            : state.kind === "here" ? c.here
            : state.kind === "line" ? fmt(c.noRoute, { d: formatKm(state.m, lang) })
            : fmt(c.left, { d: formatKm(state.m, lang), t: formatMin(state.s) })}
        </strong>
        <button type="button" className="btn btn--soft" onClick={() => showBoth.current()}><Icon.Locate size={18} /> {c.recentre}</button>
        <span className="small">© OpenFreeMap, OpenMapTiles · © OpenStreetMap</span>
      </div>
    </div>
  );
}
