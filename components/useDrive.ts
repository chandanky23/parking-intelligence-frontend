"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import { createArrival } from "@/lib/drive/arrival";
import { progress, type Route } from "@/lib/drive/route";
import { getPosition } from "@/lib/client/geo";
import { track } from "@/lib/client/track";
import { savePending } from "@/lib/drive/pending";
import type { PromptContext } from "./ArrivalPrompt";

export interface DriveTarget { lat: number; lng: number; place: string | null; side: "l" | "r" | null; name: string }
export type DrivePhase = "idle" | "loading" | "preview" | "active" | "arrived";
type Err = "noroute" | "loc" | null;

const EMPTY = { type: "FeatureCollection", features: [] } as never;
const line = (r: Route | null) => (r ? ({ type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: r.coords } }] } as never) : EMPTY);

async function fetchRoute(from: { lat: number; lng: number }, to: { lat: number; lng: number }): Promise<Route | null> {
  try {
    const r = await fetch(`/api/route?from=${from.lat.toFixed(6)},${from.lng.toFixed(6)}&to=${to.lat.toFixed(6)},${to.lng.toFixed(6)}`);
    if (!r.ok) return null;
    return ((await r.json()) as { route: Route }).route;
  } catch {
    return null;
  }
}

/**
 * Drive mode on the parking map: preview a driving route (nothing starts by itself), then follow the driver,
 * keep the screen on, notice arrival and ask "did you get a spot?". Position data stays on the phone.
 */
export function useDrive(opts: { map: RefObject<MLMap | null>; ready: boolean; setYou: (p: { lat: number; lng: number }) => void }) {
  const { map, ready, setYou } = opts;
  const [phase, setPhase] = useState<DrivePhase>("idle");
  const [target, setTarget] = useState<DriveTarget | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [left, setLeft] = useState<{ m: number; s: number } | null>(null);
  const [error, setError] = useState<Err>(null);
  const [rerouting, setRerouting] = useState(false);
  const [prompt, setPrompt] = useState<PromptContext | null>(null);

  const watch = useRef<number | null>(null);
  const lock = useRef<WakeLockSentinel | null>(null);
  const phaseRef = useRef<DrivePhase>("idle");
  const routeRef = useRef<Route | null>(null);
  const targetRef = useRef<DriveTarget | null>(null);
  const resting = useRef(0); // follow the driver again after this time (the driver moved the map)
  const offCount = useRef(0);
  const lastReroute = useRef(0);
  const arrival = useRef<ReturnType<typeof createArrival> | null>(null);
  const setPhaseBoth = (p: DrivePhase) => { phaseRef.current = p; setPhase(p); };

  // the route line (blue, white outline) lives below the position dot
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || m.getSource("route")) return;
    m.addSource("route", { type: "geojson", data: EMPTY });
    const before = m.getLayer("you-halo") ? "you-halo" : undefined;
    m.addLayer({ id: "route-casing", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 7, 18, 14] } }, before);
    m.addLayer({ id: "route-line", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#2563eb", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 4, 18, 9] } }, before);
  }, [map, ready]);

  useEffect(() => {
    routeRef.current = route;
    (map.current?.getSource("route") as GeoJSONSource | undefined)?.setData(line(route));
  }, [map, route]);

  const releaseLock = useCallback(() => { void lock.current?.release().catch(() => {}); lock.current = null; }, []);
  const acquireLock = useCallback(async () => {
    try { lock.current = (await navigator.wakeLock?.request("screen")) ?? null; } catch { /* not supported or refused: the screen may dim */ }
  }, []);

  const stopWatch = useCallback(() => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    releaseLock();
  }, [releaseLock]);

  const end = useCallback((how: "button" | "arrived" | "answered" | "left") => {
    stopWatch();
    arrival.current = null;
    setRoute(null);
    setLeft(null);
    setTarget(null);
    targetRef.current = null;
    setPhaseBoth("idle");
    track("drive_ended", { how });
  }, [stopWatch]);

  /** Show the route as a possibility (with distance and time). Nothing is tracked or started yet. */
  const preview = useCallback(async (to: DriveTarget) => {
    setError(null);
    setTarget(to);
    targetRef.current = to;
    setPhaseBoth("loading");
    let from: { lat: number; lng: number };
    try {
      const pos = await getPosition();
      from = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setYou(from);
    } catch {
      setError("loc");
      setPhaseBoth("preview");
      track("drive_previewed", { ok: false });
      return;
    }
    const r = await fetchRoute(from, to);
    if (!r) { setError("noroute"); setPhaseBoth("preview"); track("drive_previewed", { ok: false }); return; }
    setRoute(r);
    setLeft({ m: r.distanceM, s: r.durationS });
    setPhaseBoth("preview");
    track("drive_previewed", { ok: true });
    const m = map.current;
    if (m) {
      const lngs = r.coords.map((c) => c[0]), lats = r.coords.map((c) => c[1]);
      m.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: { top: 150, bottom: 230, left: 40, right: 40 }, maxZoom: 17, duration: 700 });
    }
  }, [map, setYou]);

  const reroute = useCallback(async (from: { lat: number; lng: number }) => {
    const to = targetRef.current;
    if (!to || Date.now() - lastReroute.current < 15_000) return;
    lastReroute.current = Date.now();
    setRerouting(true);
    const r = await fetchRoute(from, to);
    setRerouting(false);
    if (r && phaseRef.current === "active") { setRoute(r); setLeft({ m: r.distanceM, s: r.durationS }); }
  }, []);

  /** The driver chose to go: follow them, keep the screen on, watch for arrival. */
  const start = useCallback(() => {
    const to = targetRef.current;
    if (!to || !routeRef.current || !navigator.geolocation) return;
    setPhaseBoth("active");
    track("drive_started", {});
    arrival.current = createArrival(to);
    offCount.current = 0;
    void acquireLock();
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        setYou(here);
        const m = map.current;
        if (m && Date.now() > resting.current) m.easeTo({ center: [here.lng, here.lat], zoom: Math.max(m.getZoom(), 16.5), duration: 700 });
        const r = routeRef.current;
        if (r && phaseRef.current === "active") {
          const pr = progress(r, here.lat, here.lng);
          setLeft({ m: pr.remainingM, s: pr.remainingS });
          offCount.current = pr.off > 60 ? offCount.current + 1 : 0;
          if (offCount.current >= 3) { offCount.current = 0; void reroute(here); }
        }
        for (const ev of arrival.current?.push({ ...here, t: Date.now(), acc: p.coords.accuracy, speed: p.coords.speed }) ?? []) {
          const to2 = targetRef.current;
          if (ev.type === "arrived") { setPhaseBoth("arrived"); setRoute(null); track("drive_arrived", {}); }
          else if (ev.type === "prompt" && to2) setPrompt({ place: to2.place ?? "", side: to2.side, waitedS: ev.waitedS, via: "prompt" });
          else if (ev.type === "left" && to2) {
            // driving on: do not ask now (they are driving). Remember it and ask the next time the map is opened.
            savePending({ place: to2.place ?? "", side: to2.side, name: to2.name, waitedS: ev.waitedS, at: Date.now() });
            end("left");
          }
        }
      },
      () => { /* a missed fix is fine; the next one comes */ },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15_000 },
    );
  }, [acquireLock, end, map, reroute, setYou]);

  // the driver moves the map by hand: do not fight them for a few seconds
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const hold = (e: { originalEvent?: unknown }) => { if (e.originalEvent) resting.current = Date.now() + 8000; };
    m.on("dragstart", hold);
    m.on("zoomstart", hold);
    return () => { m.off("dragstart", hold); m.off("zoomstart", hold); };
  }, [map, ready]);

  // the browser drops the screen lock when the tab is hidden: take it again when the driver comes back
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "visible" && (phaseRef.current === "active" || phaseRef.current === "arrived")) void acquireLock(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [acquireLock]);

  useEffect(() => stopWatch, [stopWatch]);

  const wakeSupported = typeof navigator !== "undefined" && "wakeLock" in navigator;
  return { wakeSupported, phase, target, route, left, error, rerouting, prompt, preview, start, end, closePrompt: () => { setPrompt(null); if (phaseRef.current !== "idle") end("answered"); } };
}
