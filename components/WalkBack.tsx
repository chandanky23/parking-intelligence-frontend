"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MLMap, Marker } from "maplibre-gl";
import { fmt, type Locale } from "@/lib/i18n/config";
import { WALK } from "@/lib/content/walk";
import { NAV } from "@/lib/content/nav";
import { isDarkNow } from "@/lib/client/theme";
import { STYLE_DARK, STYLE_LIGHT, liftDarkBase } from "@/lib/client/map-style";
import { formatKm, formatMin, progress, type Route } from "@/lib/drive/route";
import { nextTurn, onRoad, roadBearing, type Turn } from "@/lib/drive/nav";
import { screenHeading, turnedBy, type OrientationLike } from "@/lib/drive/compass";
import { distanceM } from "@/lib/osm/geo";
import { Icon } from "./Icon";
import { Compass } from "./Compass";
import { DrivePanel } from "./DrivePanel";
import { carElement } from "./useDrive";

type Mode = "foot" | "car";
type Pos = { lat: number; lng: number };
type Info = { kind: "finding" } | { kind: "noLoc" } | { kind: "here" } | { kind: "route"; m: number; s: number } | { kind: "line"; m: number };

/**
 * Our own full-screen way back to the parked car. First an overview with the route; "Start" follows you with a
 * tilted map that turns the way you face, turn instructions and a compass. Walking by default, driving if chosen.
 */
export function WalkBack({ lang, lat, lng, onClose }: { lang: Locale; lat: number; lng: number; onClose: () => void }) {
  const c = WALK[lang];
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const arrow = useRef<Marker | null>(null);
  const mlRef = useRef<typeof import("maplibre-gl") | null>(null);
  const pos = useRef<Pos | null>(null);
  const route = useRef<Route | null>(null);
  const asked = useRef(0);
  const request = useRef(0);
  const modeRef = useRef<Mode>("foot");
  const goingRef = useRef(false);
  const northRef = useRef(false);
  const heading = useRef(0);
  const compass = useRef<number | null>(null); // from the phone's compass, when it has one
  const resting = useRef(false); // the user moved the map: leave it alone until "Re-centre"

  const [mode, setMode] = useState<Mode>("foot");
  const [going, setGoing] = useState(false);
  const [info, setInfo] = useState<Info>({ kind: "finding" });
  const [turn, setTurn] = useState<Turn | null>(null);
  const [moved, setMoved] = useState(false);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // both you and the car in view; before we know where you are, the car
  const showBoth = useCallback(() => {
    const m = mapRef.current, at = pos.current;
    if (!m) return;
    if (!at) return void m.easeTo({ center: [lng, lat], zoom: 16, duration: 0 });
    m.fitBounds([[Math.min(lng, at.lng), Math.min(lat, at.lat)], [Math.max(lng, at.lng), Math.max(lat, at.lat)]], { padding: { top: 90, bottom: 50, left: 50, right: 50 }, maxZoom: 18, bearing: 0, pitch: 0, duration: 400 });
  }, [lat, lng]);

  const follow = useCallback((duration = 600) => {
    const m = mapRef.current, at = pos.current;
    if (!m || !at || resting.current) return;
    const h = m.getContainer().clientHeight;
    m.easeTo({ center: [at.lng, at.lat], zoom: modeRef.current === "foot" ? 18 : 17.5, pitch: northRef.current ? 0 : 50, bearing: northRef.current ? 0 : heading.current, padding: { top: Math.round(h * 0.3), bottom: 0, left: 0, right: 0 }, duration });
  }, []);

  const placeArrow = useCallback(() => {
    const m = mapRef.current, ml = mlRef.current, at = pos.current;
    if (!m || !ml || !at) return;
    // drawn on the route when close to it: city GPS is often some metres beside the street
    const shown = route.current ? onRoad(route.current.coords, at.lat, at.lng, null, modeRef.current === "foot" ? 15 : 30) : at;
    arrow.current ??= new ml.Marker({ element: carElement(), rotationAlignment: "map", pitchAlignment: "viewport" }).setLngLat([shown.lng, shown.lat]).addTo(m);
    arrow.current.setLngLat([shown.lng, shown.lat]).setRotation(heading.current);
  }, []);

  const draw = useCallback(() => {
    const src = mapRef.current?.getSource("walk") as GeoJSONSource | undefined;
    src?.setData({ type: "FeatureCollection", features: route.current ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route.current.coords } }] : [] });
  }, []);

  const update = useCallback(() => {
    const at = pos.current;
    if (!at) return;
    const straight = distanceM(at.lat, at.lng, lat, lng);
    setNow(new Date());
    if (straight < (modeRef.current === "foot" ? 20 : 45)) { setTurn(null); return setInfo({ kind: "here" }); }
    // no route yet, or we are away from it (a position jump, a shortcut): never measure along a route we are not on
    const p = route.current ? progress(route.current, at.lat, at.lng) : null;
    if (!p || p.off > 40) { setTurn(null); return setInfo({ kind: "line", m: straight }); }
    setTurn(nextTurn(route.current!, at.lat, at.lng));
    setInfo({ kind: "route", m: p.remainingM, s: p.remainingS });
  }, [lat, lng]);

  const fetchRoute = useCallback(async (force = false) => {
    const at = pos.current;
    if (!at || (!force && Date.now() - asked.current < 15_000)) return;
    asked.current = Date.now();
    const mine = ++request.current;
    try {
      const r = await fetch(`/api/route?${modeRef.current === "foot" ? "mode=foot&" : ""}from=${at.lat.toFixed(6)},${at.lng.toFixed(6)}&to=${lat.toFixed(6)},${lng.toFixed(6)}`);
      if (r.ok && mine === request.current) route.current = ((await r.json()) as { route: Route }).route;
    } catch {} // keep the straight-line distance
    if (mine !== request.current) return;
    draw();
    update();
  }, [draw, lat, lng, update]);

  useEffect(() => {
    let off = false, watch: number | undefined;
    (async () => {
      const ml = await import("maplibre-gl");
      if (off || !box.current) return;
      mlRef.current = ml;
      ml.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      const dark = isDarkNow();
      const map = new ml.Map({ container: box.current, style: dark ? STYLE_DARK : STYLE_LIGHT, center: [lng, lat], zoom: 16, attributionControl: false, pixelRatio: Math.min(window.devicePixelRatio || 1, 2) });
      mapRef.current = map;
      const el = document.createElement("div");
      el.className = "dp-pin";
      el.textContent = "P";
      new ml.Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
      const hold = (e: { originalEvent?: unknown }) => { if (e.originalEvent && goingRef.current) { resting.current = true; setMoved(true); } };
      for (const ev of ["dragstart", "zoomstart", "rotatestart", "pitchstart"] as const) map.on(ev, hold);
      map.on("load", () => {
        if (dark) liftDarkBase(map);
        map.addSource("walk", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        const round = { "line-cap": "round", "line-join": "round" } as const;
        map.addLayer({ id: "walk-casing", type: "line", source: "walk", layout: round, paint: { "line-color": dark ? "#000000" : "#0e1b4d", "line-width": 12 } });
        map.addLayer({ id: "walk", type: "line", source: "walk", layout: round, paint: { "line-color": "#d6f53b", "line-width": 8 } });
        draw();
        placeArrow();
        showBoth();
      });
      setReady(true);
      if (!navigator.geolocation) return setInfo({ kind: "noLoc" });
      watch = navigator.geolocation.watchPosition(
        (p) => {
          const first = !pos.current;
          pos.current = { lat: p.coords.latitude, lng: p.coords.longitude };
          // moving fast enough, the direction of travel is best; standing or walking, the compass; else the road
          const moving = (p.coords.speed ?? 0) > 3 && p.coords.heading !== null && Number.isFinite(p.coords.heading);
          heading.current = (moving ? p.coords.heading : compass.current ?? (route.current ? roadBearing(route.current.coords, pos.current.lat, pos.current.lng) : null)) ?? heading.current;
          placeArrow();
          update();
          if (first) showBoth();
          if (goingRef.current) follow();
          if (!route.current || progress(route.current, pos.current.lat, pos.current.lng).off > 40) void fetchRoute();
        },
        () => { if (!pos.current && !off) setInfo({ kind: "noLoc" }); },
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 20_000 },
      );
    })();
    return () => {
      off = true;
      if (watch !== undefined) navigator.geolocation.clearWatch(watch);
      arrow.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [draw, fetchRoute, follow, lat, lng, placeArrow, showBoth, update]);

  // while following, the route is as bold as on the driving screen
  useEffect(() => {
    const m = mapRef.current;
    if (!m?.getLayer("walk")) return;
    m.setPaintProperty("walk", "line-width", going ? 15 : 8);
    m.setPaintProperty("walk-casing", "line-width", going ? 21 : 12);
  }, [going]);

  // turn with the phone while guiding; and keep the screen on
  useEffect(() => {
    if (!going) return;
    let last = 0, lock: WakeLockSentinel | null = null;
    const onTurn = (e: Event) => {
      const h = screenHeading(e as unknown as OrientationLike, window.screen.orientation?.angle ?? 0);
      if (h === null) return;
      compass.current = h;
      if (modeRef.current !== "foot" || Date.now() - last < 250 || turnedBy(h, heading.current) < 6) return;
      last = Date.now();
      heading.current = h;
      placeArrow();
      follow(200);
    };
    const type = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.addEventListener(type, onTurn);
    const keep = async () => { try { if (document.visibilityState === "visible") lock = (await navigator.wakeLock?.request("screen")) ?? null; } catch {} };
    void keep();
    document.addEventListener("visibilitychange", keep);
    return () => {
      window.removeEventListener(type, onTurn);
      document.removeEventListener("visibilitychange", keep);
      void lock?.release().catch(() => {});
    };
  }, [going, follow, placeArrow]);

  const recentre = () => { resting.current = false; setMoved(false); follow(); };
  const start = () => {
    // iOS only allows asking for the compass from a tap
    const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
    void D?.requestPermission?.().catch(() => {});
    goingRef.current = true;
    setGoing(true);
    // face along the route at once; the compass or GPS takes over with the first reading
    const at = pos.current;
    heading.current = compass.current ?? (at && route.current ? roadBearing(route.current.coords, at.lat, at.lng) : null) ?? heading.current;
    placeArrow();
    recentre();
  };
  const stop = () => {
    goingRef.current = false;
    setGoing(false);
    resting.current = false;
    northRef.current = false;
    setMoved(false);
    mapRef.current?.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    showBoth();
  };
  const choose = (next: Mode) => {
    if (next === modeRef.current) return;
    modeRef.current = next;
    setMode(next);
    route.current = null;
    setInfo(pos.current ? { kind: "finding" } : info);
    draw();
    void fetchRoute(true);
  };
  const toggleNorth = () => { northRef.current = !northRef.current; if (going) recentre(); else mapRef.current?.easeTo({ bearing: 0, pitch: 0 }); };

  const summary = info.kind === "finding" ? c.finding
    : info.kind === "noLoc" ? c.noLoc
    : info.kind === "here" ? c.here
    : info.kind === "line" ? fmt(c.noRoute, { d: formatKm(info.m, lang) })
    : null;
  const arriveAt = info.kind === "route" ? new Date(now.getTime() + info.s * 1000).toLocaleTimeString(lang === "de" ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) : "";

  return (
    <div className="walk-full" role="dialog" aria-modal="true" aria-label={c.start} data-nav={going}>
      <div className="walk-stage">
        <div ref={box} className="walk-map" />
        {!going && <button type="button" className="btn btn--icon map-btn walk-close" aria-label={c.close} onClick={onClose}><Icon.Close size={22} /></button>}
        {ready && <Compass map={mapRef} lang={lang} label={c.compass} onClick={toggleNorth} />}
        {going && moved && <button type="button" className="btn walk-recentre" onClick={recentre}>{NAV[lang].recentre}</button>}
      </div>
      {!going ? (
        <div className="walk-bar">
          <div className="walk-modes" role="group" aria-label={c.modeLabel}>
            {(["foot", "car"] as const).map((k) => <button key={k} type="button" aria-current={mode === k} onClick={() => choose(k)}>{c[k]}</button>)}
          </div>
          <strong role="status">{summary ?? (info.kind === "route" ? fmt(mode === "foot" ? c.left : c.byCar, { d: formatKm(info.m, lang), t: formatMin(info.s) }) : "")}</strong>
          {mode === "car" && <span className="walk-note">{NAV[lang].safety}</span>}
          <button type="button" className="dp-btn dp-btn--solid" disabled={info.kind !== "route" && info.kind !== "line"} onClick={start}><Icon.Route size={18} /> {c.go}</button>
          <button type="button" className="dp-btn" onClick={showBoth}><Icon.Locate size={18} /> {c.recentre}</button>
          <span className="walk-note">© OpenFreeMap, OpenMapTiles · © OpenStreetMap</span>
        </div>
      ) : (
        <DrivePanel
          lang={lang}
          phase={info.kind === "here" ? "arrived" : "active"}
          arrivedText={c.here}
          turn={turn}
          destName={c.yourCar}
          left={info.kind === "route" ? { m: info.m, s: info.s } : null}
          arriveAt={arriveAt}
          rerouting={info.kind !== "route"}
          offRouteText={summary ?? ""}
          keepOnText={null}
          onEnd={stop}
        />
      )}
    </div>
  );
}
