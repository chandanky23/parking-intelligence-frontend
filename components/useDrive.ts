"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { GeoJSONSource, Map as MLMap, Marker } from "maplibre-gl";
import { createArrival } from "@/lib/drive/arrival";
import { progress, type Route } from "@/lib/drive/route";
import { currentStreet, nextTurn, onRoad, roadBearing, type Turn } from "@/lib/drive/nav";
import { getPosition } from "@/lib/client/geo";
import { track } from "@/lib/client/track";
import { savePending } from "@/lib/drive/pending";
import { isDarkNow } from "@/lib/client/theme";
import type { ParkOption } from "@/lib/drive/parking-options";
import type { PromptContext } from "./ArrivalPrompt";

export interface DriveTarget { lat: number; lng: number; place: string | null; side: "l" | "r" | null; name: string }
export type DrivePhase = "idle" | "loading" | "preview" | "active" | "arrived";
type Err = "noroute" | "loc" | null;

/** The car on the map: an arrow that lies flat and points where we drive. */
function carElement(): HTMLElement {
  const el = document.createElement("div");
  el.className = "nav-car";
  el.innerHTML = '<svg viewBox="0 0 24 24" width="52" height="52" aria-hidden="true"><path d="M12 2.5 20 21 12 17 4 21Z" fill="currentColor" stroke="var(--car-edge)" stroke-width="2" stroke-linejoin="round"/></svg>';
  return el;
}

const SPOT_ARRIVE_M = 20;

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
export function useDrive(opts: { map: RefObject<MLMap | null>; ml: RefObject<typeof import("maplibre-gl") | null>; ready: boolean; setYou: (p: { lat: number; lng: number }) => void }) {
  const { map: mapRef, ml: mlRef, ready, setYou } = opts;
  const [turn, setTurn] = useState<Turn | null>(null);
  const [street, setStreet] = useState("");
  const [kmh, setKmh] = useState<number | null>(null);
  const [following, setFollowing] = useState(true);
  const [facing, setFacing] = useState(0);
  // a parking spot the driver chose; the route leads there until they cancel it
  const [picked, setPicked] = useState<ParkOption | null>(null);
  const goalRef = useRef<DriveTarget | null>(null);
  const routeJob = useRef(0);
  const car = useRef<Marker | null>(null);
  const here = useRef<{ lat: number; lng: number } | null>(null);
  const heading = useRef(0);
  const glide = useRef(0);
  const northUp = useRef(false);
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
    const m = mapRef.current;
    if (!m || !ready || m.getSource("route")) return;
    m.addSource("route", { type: "geojson", data: EMPTY });
    const before = m.getLayer("you-halo") ? "you-halo" : undefined;
    m.addLayer({ id: "route-casing", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": isDarkNow() ? "#000000" : "#0e1b4d", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 7, 18, 14] } }, before);
    m.addLayer({ id: "route-line", type: "line", source: "route", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#d6f53b", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 4, 18, 9] } }, before);
  }, [mapRef, ready]);

  useEffect(() => {
    routeRef.current = route;
    (mapRef.current?.getSource("route") as GeoJSONSource | undefined)?.setData(line(route));
  }, [mapRef, route]);

  const releaseLock = useCallback(() => { void lock.current?.release().catch(() => {}); lock.current = null; }, []);
  const acquireLock = useCallback(async () => {
    try { lock.current = (await navigator.wakeLock?.request("screen")) ?? null; } catch { /* not supported or refused: the screen may dim */ }
  }, []);

  /** Heading-up, tilted view with the car in the lower part of the screen. */
  const follow = useCallback(() => {
    const m = mapRef.current, at = here.current;
    if (!m || !at) return;
    // the car sits in the middle of what the footer leaves visible
    const footer = m.getContainer().parentElement?.querySelector<HTMLElement>(".dp")?.offsetHeight ?? 0;
    // same duration and pace as the car, so it stays at one spot on the screen instead of running ahead
    m.easeTo({ easing: (t) => t, center: [at.lng, at.lat], zoom: 17.5, pitch: northUp.current ? 0 : 55, bearing: northUp.current ? 0 : heading.current, padding: { top: Math.round(m.getContainer().clientHeight * 0.3), bottom: footer, left: 0, right: 0 }, duration: 800 });
  }, [mapRef]);

  /** Slide the car to its new place. */
  const moveCar = useCallback((to: { lat: number; lng: number }) => {
    const marker = car.current;
    if (!marker) return;
    cancelAnimationFrame(glide.current);
    const from = marker.getLngLat(), began = performance.now();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { marker.setLngLat([to.lng, to.lat]); return; }
    const step = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - began) / 800));
      marker.setLngLat([from.lng + (to.lng - from.lng) * t, from.lat + (to.lat - from.lat) * t]);
      if (t < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  }, []);

  /** Move the car, turn the map and update what the driver reads. */
  const drivePosition = useCallback((at: { lat: number; lng: number }, gps: { heading: number | null; speed: number | null }) => {
    const r = routeRef.current;
    const moving = (gps.speed ?? 0) > 1.5 && gps.heading !== null && Number.isFinite(gps.heading);
    heading.current = (moving ? gps.heading : r ? roadBearing(r.coords, at.lat, at.lng) : null) ?? heading.current;
    setFacing(heading.current);
    // drawn on the road; distances, rerouting and arrival keep using the real fix
    const shown = r ? onRoad(r.coords, at.lat, at.lng, moving ? gps.heading : null) : at;
    here.current = shown;
    const m = mapRef.current, lib = mlRef.current;
    if (m && lib) {
      car.current ??= new lib.Marker({ element: carElement(), rotationAlignment: "map", pitchAlignment: "viewport" }).setLngLat([shown.lng, shown.lat]).addTo(m);
      car.current.setRotation(heading.current);
      moveCar(shown);
    }
    setTurn(r ? nextTurn(r, at.lat, at.lng) : null);
    setStreet(r ? currentStreet(r, at.lat, at.lng) : "");
    setKmh(gps.speed !== null && gps.speed >= 0 ? Math.round(gps.speed * 3.6) : null);
    if (Date.now() > resting.current) { setFollowing(true); follow(); }
  }, [follow, mapRef, mlRef, moveCar]);

  const recentre = useCallback(() => { resting.current = 0; setFollowing(true); follow(); }, [follow]);

  /** Compass tap: switch between "the way I drive is up" and "north is up". */
  const toggleNorth = useCallback(() => { northUp.current = !northUp.current; recentre(); }, [recentre]);

  /** Back to the normal flat, north-up map. */
  const leaveDriveView = useCallback(() => {
    cancelAnimationFrame(glide.current);
    car.current?.remove();
    car.current = null;
    setTurn(null);
    setStreet("");
    setKmh(null);
    setFollowing(true);
    resting.current = 0;
    northUp.current = false;
    const m = mapRef.current;
    if (m && (m.getPitch() || m.getBearing())) m.easeTo({ pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 600 });
  }, [mapRef]);

  const stopWatch = useCallback(() => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    releaseLock();
  }, [releaseLock]);

  const end = useCallback((how: "button" | "arrived" | "answered" | "left") => {
    stopWatch();
    leaveDriveView();
    arrival.current = null;
    goalRef.current = null;
    routeJob.current++;
    setPicked(null);
    setRoute(null);
    setLeft(null);
    setTarget(null);
    targetRef.current = null;
    setPhaseBoth("idle");
    track("drive_ended", { how });
  }, [leaveDriveView, stopWatch]);

  /** Show the route as a possibility (with distance and time). Nothing is tracked or started yet. */
  const preview = useCallback(async (to: DriveTarget) => {
    setError(null);
    setTarget(to);
    targetRef.current = to;
    goalRef.current = to;
    setPicked(null);
    setPhaseBoth("loading");
    let from: { lat: number; lng: number };
    try {
      const pos = await getPosition();
      from = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setYou(from);
      here.current = from;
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
    const m = mapRef.current;
    if (m) {
      const lngs = r.coords.map((c) => c[0]), lats = r.coords.map((c) => c[1]);
      m.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: { top: 150, bottom: 230, left: 40, right: 40 }, maxZoom: 17, duration: 700 });
    }
  }, [mapRef, setYou]);

  const reroute = useCallback(async (from: { lat: number; lng: number }) => {
    const to = goalRef.current;
    if (!to || Date.now() - lastReroute.current < 15_000) return;
    lastReroute.current = Date.now();
    setRerouting(true);
    const job = ++routeJob.current;
    const r = await fetchRoute(from, to);
    setRerouting(false);
    if (r && job === routeJob.current && phaseRef.current === "active") { setRoute(r); setLeft({ m: r.distanceM, s: r.durationS }); }
  }, []);

  /** Take a parking spot (or drop it again with null): the route and arrival follow the choice. */
  const choose = useCallback(async (option: ParkOption | null) => {
    const dest = targetRef.current, from = here.current;
    if (!dest || phaseRef.current !== "active") return;
    const goal: DriveTarget = option ? { lat: option.lat, lng: option.lng, place: option.wayId ?? null, side: option.side ?? null, name: option.name ?? dest.name } : dest;
    goalRef.current = goal;
    setPicked(option);
    // a spot is often only 40 m ahead: the usual 45 m would call that arrived the moment it is chosen
    arrival.current = createArrival(goal, option ? { arriveM: SPOT_ARRIVE_M } : {});
    offCount.current = 0;
    const job = ++routeJob.current;
    if (!from) return;
    lastReroute.current = Date.now();
    const r = await fetchRoute(from, goal);
    // without a new route the marker still shows the spot; the old line would mislead, so it goes
    if (job !== routeJob.current) return;
    setRoute(r);
    setTurn(r ? nextTurn(r, from.lat, from.lng) : null);
    setLeft(r ? { m: r.distanceM, s: r.durationS } : null);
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
    resting.current = 0;
    // change the view at once, from the position the route started at; the first GPS fix may take a moment
    if (here.current) drivePosition(here.current, { heading: null, speed: null });
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        const at = { lat: p.coords.latitude, lng: p.coords.longitude };
        setYou(at);
        if (phaseRef.current === "active" || phaseRef.current === "arrived") drivePosition(at, { heading: p.coords.heading, speed: p.coords.speed });
        const r = routeRef.current;
        if (r && phaseRef.current === "active") {
          const pr = progress(r, at.lat, at.lng);
          setLeft({ m: pr.remainingM, s: pr.remainingS });
          offCount.current = pr.off > 60 ? offCount.current + 1 : 0;
          if (offCount.current >= 3) { offCount.current = 0; void reroute(at); }
        }
        for (const ev of arrival.current?.push({ ...at, t: Date.now(), acc: p.coords.accuracy, speed: p.coords.speed }) ?? []) {
          const to2 = goalRef.current;
          if (ev.type === "arrived") { setPhaseBoth("arrived"); setRoute(null); setTurn(null); track("drive_arrived", {}); }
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
  }, [acquireLock, drivePosition, end, reroute, setYou]);

  // the driver moves the map by hand: do not fight them for a few seconds
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    const hold = (e: { originalEvent?: unknown }) => { if (e.originalEvent) { resting.current = Date.now() + 8000; if (phaseRef.current === "active") setFollowing(false); } };
    m.on("dragstart", hold);
    m.on("zoomstart", hold);
    m.on("rotatestart", hold);
    m.on("pitchstart", hold);
    return () => { m.off("dragstart", hold); m.off("zoomstart", hold); m.off("rotatestart", hold); m.off("pitchstart", hold); };
  }, [mapRef, ready]);

  // the browser drops the screen lock when the tab is hidden: take it again when the driver comes back
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "visible" && (phaseRef.current === "active" || phaseRef.current === "arrived")) void acquireLock(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [acquireLock]);

  useEffect(() => stopWatch, [stopWatch]);

  const wakeSupported = typeof navigator !== "undefined" && "wakeLock" in navigator;
  return { turn, street, kmh, facing, picked, choose, following, recentre, toggleNorth, wakeSupported, phase, target, route, left, error, rerouting, prompt, preview, start, end, closePrompt: () => { setPrompt(null); if (phaseRef.current !== "idle") end("answered"); } };
}
