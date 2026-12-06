"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GeoJSONSource, LayerSpecification, Map as MLMap, Marker } from "maplibre-gl";
import type { Dict } from "@/lib/i18n/de";
import { fmt, smartTime, type Locale } from "@/lib/i18n/config";
import { berlinToDate, localParts } from "@/lib/rules/time";
import { profileStore, spotStore } from "@/lib/client/store";
import { geohash, getPosition } from "@/lib/client/geo";
import { track } from "@/lib/client/track";
import { cellsAhead, cellsAround, cellsForView, loadCell, pickEvictions } from "@/lib/osm/cells";
import { StreetCells, WayLineCache, type StreetDiff } from "@/lib/osm/stream";
import { distanceM, geohashCenter } from "@/lib/osm/geo";
import { answerSides, nearestBays, nearestMachines, nearestWays, tapHits, type CellData } from "@/lib/osm/query";
import { explainSide } from "@/lib/osm/why";
import { WHY } from "@/lib/content/why";
import { isInformative, summarize, wayTimelines, type Segment } from "@/lib/osm/timeline";
import { isDarkNow } from "@/lib/client/theme";
import { STYLE_DARK, STYLE_LIGHT, liftDarkBase } from "@/lib/client/map-style";
import { CLASS_COLOR, classify, bayFeatures, lotFeatures, machineFeatures, type Line, type ParkClass } from "@/lib/osm/style";
import type { Verdict } from "@/lib/rules/types";
import type { Place } from "@/lib/server/geocode";
import { describeVerdict, requirementLabel } from "./VerdictCard";
import { ParkSheet } from "./ParkSheet";
import { BAY_ICON } from "@/lib/osm/bay-icons";
import { Icon } from "./Icon";
import { PayExplainer } from "./PayExplainer";
import { MachineHelp } from "./MachineHelp";
import { DiscHelper } from "./DiscHelper";
import { RentalNote } from "./RentalNote";
import { holidayNotice } from "@/lib/content/holiday";
import { PLACES } from "@/lib/content/places";
import { MAX_PLACES, placesStore } from "@/lib/client/places";
import { historyStore } from "@/lib/client/history";
import { fetchReports, sendReports } from "@/lib/client/api";
import { recentPins } from "@/lib/mine";
import type { LiveTag, ReportCounts } from "@/lib/reports";
import { zoneAt } from "@/lib/osm/places";
import { ArrivalPrompt, type PromptContext } from "./ArrivalPrompt";
import { findAlternatives, type Alt } from "@/lib/osm/alternatives";
import { zoneNotice, type ZoneRow } from "@/lib/osm/zonenew";
import { readPending, clearPending } from "@/lib/drive/pending";
import { useDrive } from "./useDrive";
import { formatKm, formatMin, nearGoal } from "@/lib/drive/route";
import { NAV } from "@/lib/content/nav";
import { DrivePanel, ParkKey, ParkHead } from "./DrivePanel";
import { limitHere, loadSpeedCell, speedCellOf } from "@/lib/drive/speedlimit";
import { timedCaption } from "@/lib/osm/speed";
import { onRoad, roadBearing } from "@/lib/drive/nav";
import { voiceCue } from "@/lib/drive/voice";
import { safeLocal } from "@/lib/client/safe-storage";
import { PANEL } from "@/lib/content/drive-panel";
import { clearResume, readResume, saveResume, type Resume } from "@/lib/drive/resume";
import { bothSides, merge, parkingAhead, type Ahead } from "@/lib/drive/ahead";
import { Compass } from "./Compass";
import { WALK } from "@/lib/content/walk";
import { EMPTY_PARTS, composeAddress, rankResults, retryWithoutPostcode, splitAddress, type AddressParts } from "@/lib/search/address";

const BERLIN: [number, number] = [13.405, 52.52];
const MIN_ZOOM = 13.5;
const MAX_CELLS = 24;
const yieldMain = () => new Promise<void>((r) => setTimeout(r, 0));
const LEGEND: ParkClass[] = ["free", "paid", "residents", "ban", "unclear", "none"];

/** Line width (px) by zoom: thick enough to read at a glance, offset so the line sits beside the street, not on its name. */
const W: [number, number][] = [[13, 3], [15, 4.5], [16, 6], [17, 8], [18, 10], [19, 13], [20, 16], [22, 24]];
const O: [number, number][] = [[13, 3], [15, 5], [16, 8], [17, 12], [18, 19], [19, 31], [20, 49], [22, 110]];
const stops = (a: [number, number][], k = 1) => ["interpolate", ["linear"], ["zoom"], ...a.flatMap(([z, v]) => [z, v * k])];
const colorFor = (dark: boolean) => ["match", ["get", "c"], ...Object.entries({ ...CLASS_COLOR, ...(dark ? { unclear: "#94a3b8" } : {}) }).flat(), dark ? "#94a3b8" : "#475569"];

/**
 * While driving, the colours are glanced at on a tilted map: only rules we are sure of (nothing assumed, unclear or
 * to be checked on the signs), drawn thicker and a little further out so they clear the route line.
 */
function streetsForDriving(map: MLMap, driving: boolean) {
  if (!map.getLayer("solid")) return;
  const sign = ["case", ["==", ["get", "d"], "l"], -1, 1];
  const offset = ["interpolate", ["linear"], ["zoom"], ...O.flatMap(([z, v]) => [z, ["*", sign, driving ? v * 1.35 : v]])];
  const known = ["in", ["get", "c"], ["literal", ["free", "paid", "residents", "ban"]]];
  const sure = ["all", known, ["!=", ["get", "chk"], 1]];
  map.setFilter("solid", (driving ? sure : known) as never);
  map.setFilter("casing", (driving ? sure : ["!=", ["get", "c"], "none"]) as never);
  map.setPaintProperty("solid", "line-width", stops(W, driving ? 1.5 : 1) as never);
  map.setPaintProperty("casing", "line-width", stops(W.map(([z, w]) => [z, (driving ? w * 1.5 : w) + 3.5])) as never);
  for (const id of ["solid", "casing"]) map.setPaintProperty(id, "line-offset", offset as never);
}

function addStreetLayers(map: MLMap, before?: string, dark = false) {
  const COLOR = colorFor(dark);
  // one layer per kind for both street sides (half as many layers to draw on every frame of a zoom); the side only flips the offset's sign
  const sign = ["case", ["==", ["get", "d"], "l"], -1, 1];
  const offset = ["interpolate", ["linear"], ["zoom"], ...O.flatMap(([z, v]) => [z, ["*", sign, v]])];
  const cls = (list: string[]) => ["in", ["get", "c"], ["literal", list]];
  // zoomed far out the screen holds thousands of lines: the costly extras (outline, dashes, grey "nothing mapped" lines) wait until you are closer
  const layer = (id: string, filter: unknown, paint: Record<string, unknown>, minzoom = 13) =>
    map.addLayer({ id, type: "line", source: "streets", minzoom, filter, layout: { "line-cap": "butt", "line-join": "round" }, paint: { "line-offset": offset, ...paint } } as unknown as LayerSpecification, before);
  layer("casing", ["!=", ["get", "c"], "none"], { "line-color": dark ? "#0b0a09" : "#ffffff", "line-width": stops(W.map(([z, w]) => [z, w + 3.5])), "line-opacity": 0.95 }, 15);
  layer("none", ["==", ["get", "c"], "none"], { "line-color": dark ? "#64748b" : "#b4bdc9", "line-width": stops(W, 0.3), "line-dasharray": [1.5, 2], "line-opacity": 0.8 }, 15.5);
  layer("dash", cls(["free_assumed", "unclear"]), { "line-color": COLOR, "line-width": stops(W), "line-dasharray": [2.2, 1.2] }, 14.5);
  layer("solid", cls(["free", "paid", "residents", "ban"]), { "line-color": COLOR, "line-width": stops(W) });
  layer("chk", ["all", ["==", ["get", "chk"], 1], ["!=", ["get", "c"], "none"]], { "line-color": "#ffffff", "line-width": stops(W, 0.28), "line-dasharray": [1, 2.4] }, 16);
}

/** The round marker (coloured disc, white ring, white symbol) as an image for the map. 28 px at 2x. */
function bayImage(kind: "d" | "e"): ImageData | null {
  const px = 56, c = document.createElement("canvas");
  c.width = c.height = px;
  const g = c.getContext("2d");
  if (!g) return null;
  const ic = BAY_ICON[kind];
  g.beginPath(); g.arc(px / 2, px / 2, px / 2 - 1, 0, Math.PI * 2); g.fillStyle = "#fff"; g.fill();
  g.beginPath(); g.arc(px / 2, px / 2, px / 2 - 4, 0, Math.PI * 2); g.fillStyle = ic.color; g.fill();
  g.translate(px / 2 - 15, px / 2 - 15); g.scale(30 / 24, 30 / 24);
  g.fillStyle = "#fff"; g.strokeStyle = "#fff"; g.lineWidth = 2.2; g.lineCap = "round"; g.lineJoin = "round";
  g.fill(new Path2D(ic.fill));
  if (ic.line) g.stroke(new Path2D(ic.line));
  return g.getImageData(0, 0, px, px);
}

const whenDate = (now: Date, i: number) =>
  i === 0 ? now : i < 4 ? new Date(now.getTime() + [0, 60, 120, 240][i] * 60_000) : berlinToDate(localParts(new Date(now.getTime() + 864e5)).date, "09:00");

const eurText = (eur: number[] | undefined, lang: Locale) => {
  if (!eur?.length) return null;
  const f = (n: number) => n.toLocaleString(lang === "de" ? "de-DE" : "en-GB", { minimumFractionDigits: n % 1 ? 2 : 0 });
  const lo = Math.min(...eur), hi = Math.max(...eur);
  return lo === hi ? f(lo) : `${f(lo)}–${f(hi)}`;
};

/** The round disabled / EV symbol, same drawing as on the map. */
function BaySymbol({ kind, size }: { kind: "d" | "e"; size: number }) {
  const ic = BAY_ICON[kind];
  return (
    <svg className="bay-sym" width={size} height={size} viewBox="-3 -3 30 30" aria-hidden>
      <circle cx="12" cy="12" r="14" fill={ic.color} stroke="#fff" strokeWidth="2" />
      <path d={ic.fill} fill="#fff" />
      {ic.line && <path d={ic.line} fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

interface Props { lang: Locale; t: Dict["nearby"]; tv: Pick<Dict, "verdict" | "req" | "park" | "remind" | "install">; back: string }

export function NearbyMap({ lang, t, tv, back }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const mlRef = useRef<typeof import("maplibre-gl") | null>(null);
  const store = useRef(new Map<string, CellData>());
  const missing = useRef(new Set<string>());
  const wayLines = useRef(new WayLineCache());
  const drawn = useRef(new StreetCells());
  const job = useRef(0);
  const ahead = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const selRef = useRef<{ lat: number; lng: number } | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);

  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [dataError, setDataError] = useState(false);
  const [outside, setOutside] = useState(false);
  const [zoomedOut, setZoomedOut] = useState(false);
  const [cells, setCells] = useState<CellData[]>([]);
  const [now, setNow] = useState<Date | null>(null);
  const [whenIdx, setWhenIdx] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const openRef = useRef(true);
  const [selected, setSelected] = useState<{ lat: number; lng: number; r: number; src: "tap" | "search" | "locate" } | null>(null);
  const [you, setYou] = useState<{ lat: number; lng: number } | null>(null);
  const [locDenied, setLocDenied] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [showBays, setShowBays] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState(false);
  const [picked, setPicked] = useState<string | null>(null); // the text of the chosen result: no new suggestions until it is edited
  const [parts, setParts] = useState<AddressParts>(EMPTY_PARTS);
  const [showParts, setShowParts] = useState(false);
  const [parkFor, setParkFor] = useState<{ verdict: Verdict; lat: number; lng: number } | null>(null);
  const spot = spotStore.use();
  const places = placesStore.use();
  const history = historyStore.use();
  // "mine": show saved places and recent spots; "only" hides everything else (kept on this phone)
  const [mine, setMine] = useState({ fav: false, recent: false, only: false });
  const minePins = useRef<Marker[]>([]);
  const onlyMine = mine.only && (mine.fav || mine.recent);
  const carRef = useRef<Marker | null>(null);
  const drive = useDrive({ map: mapRef, ml: mlRef, ready, setYou });
  const driving = useRef(false);
  // keep the street data and map pieces you looked at on this device, so the map still works with a weak signal (see public/sw.js)
  useEffect(() => { navigator.serviceWorker?.register("/sw.js", { scope: "/" }).catch(() => {}); }, []);
  const wasDriving = useRef(false);
  useEffect(() => {
    driving.current = drive.phase !== "idle";
    // after a drive the card is open again, so a tap anywhere picks a new place (a closed card ignores taps away from streets)
    if (wasDriving.current && drive.phase === "idle") { openRef.current = true; setDetailsOpen(true); }
    wasDriving.current = drive.phase !== "idle";
  }, [drive.phase]);
  const [stats, setStats] = useState<{ n: number; yes: number } | null>(null);
  const [community, setCommunity] = useState<ReportCounts | null>(null);
  const [usual, setUsual] = useState<"easy" | "hard" | null>(null);
  const [reported, setReported] = useState(false);
  const [late, setLate] = useState<PromptContext | null>(null);
  const [zoneList, setZoneList] = useState<ZoneRow[]>([]);

  useEffect(() => {
    const first = setTimeout(() => setNow(new Date()), 0);
    const tick = setInterval(() => setNow(new Date()), 60_000);
    // coming back from another app: rules may have changed meanwhile, do not wait for the next minute
    const back = () => { if (document.visibilityState === "visible") setNow(new Date()); };
    document.addEventListener("visibilitychange", back);
    return () => { clearTimeout(first); clearInterval(tick); document.removeEventListener("visibilitychange", back); };
  }, []);

  /** Apply a per-cell diff to the street layer (only the changes travel to the map's worker). */
  const applyDiff = useCallback((d: StreetDiff) => {
    const src = mapRef.current?.getSource("streets") as GeoJSONSource | undefined;
    if (!src || (!d.add.length && !d.update.length && !d.remove.length)) return;
    void src.updateData({
      remove: d.remove, add: d.add as never,
      update: d.update.map((u) => ({ id: u.id, addOrUpdateProperties: [{ key: "c", value: u.c }, { key: "chk", value: u.chk }] })),
    }).catch(() => {});
  }, []);

  /** Make sure the cells for these hashes are loaded; returns true if any exist (i.e. we cover this area). */
  const ensure = useCallback(async (hashes: string[], quiet = false) => {
    const todo = hashes.filter((h) => !store.current.has(h) && !missing.current.has(h));
    const res = await Promise.allSettled(todo.map(async (h) => [h, await loadCell(h)] as const));
    let failed = false;
    for (const r of res) {
      if (r.status === "rejected") failed = true;
      else if (r.value[1]) store.current.set(r.value[0], r.value[1]);
      else missing.current.add(r.value[0]);
    }
    if (!quiet) {
      setDataError(failed);
      if (failed) track("map_error", { kind: "data" });
    }
    if (todo.length) {
      // forget the cells farthest from the view so a long session stays light
      const c = mapRef.current?.getCenter();
      if (c) {
        const keep = new Set([...hashes, ...(selRef.current ? cellsAround(selRef.current.lat, selRef.current.lng) : [])]);
        for (const g of pickEvictions([...store.current.keys()], keep, [c.lat, c.lng], MAX_CELLS)) {
          store.current.delete(g);
          const keys = drawn.current.dropCell(g);
          if (keys.length) applyDiff({ add: [], update: [], remove: keys });
        }
      }
      setCells([...store.current.values()]);
    }
    return hashes.some((h) => store.current.has(h));
  }, [applyDiff]);

  const loadView = useCallback(async () => {
    const map = mapRef.current;
    if (!map) return;
    const low = map.getZoom() < MIN_ZOOM;
    setZoomedOut(low);
    if (low) return;
    const b = map.getBounds();
    setOutside(!(await ensure(cellsForView(b.getSouth(), b.getWest(), b.getNorth(), b.getEast()))));
    // once the map has been still for a moment, load the cells just outside the view so the next pan never waits
    clearTimeout(ahead.current);
    ahead.current = setTimeout(() => {
      if (map.isMoving()) return;
      const a = map.getBounds();
      void ensure(cellsAhead(a.getSouth(), a.getWest(), a.getNorth(), a.getEast()).slice(0, 6), true);
    }, 700);
  }, [ensure]);

  /** r = how far (m) we look for a street: wider for addresses, which are often inside the building */
  const place = useCallback(async (lat: number, lng: number, r = 40, src: "tap" | "search" | "locate" = "tap") => {
    const map = mapRef.current, ml = mlRef.current;
    if (!map || !ml) return;
    if (!openRef.current) {
      // the details card is closed: only a tap that selects a street (or bay) may bring it back; an empty tap changes nothing
      await ensure(cellsAround(lat, lng));
      if (!tapHits([...store.current.values()], lat, lng, r)) return;
    }
    setSelected({ lat, lng, r, src });
    selRef.current = { lat, lng };
    setDetailsOpen(true);
    if (markerRef.current) markerRef.current.setLngLat([lng, lat]);
    else markerRef.current = new ml.Marker({ color: isDarkNow() ? "#f3efe6" : "#15120e" }).setLngLat([lng, lat]).addTo(map);
    setOutside(!(await ensure(cellsAround(lat, lng))));
  }, [ensure]);

  const locate = useCallback(async (fly = true) => {
    try {
      const pos = await getPosition();
      const { latitude: lat, longitude: lng } = pos.coords;
      setYou({ lat, lng });
      setLocDenied(false);
      mapRef.current?.flyTo({ center: [lng, lat], zoom: Math.max(mapRef.current.getZoom(), 17), duration: fly ? 900 : 0 });
      track("map_location", { result: "ok" });
      void place(lat, lng, 45, "locate");
    } catch {
      track("map_location", { result: "denied" });
      setLocDenied(true);
    }
  }, [place]);

  // ── create the map
  useEffect(() => {
    let disposed = false;
    let created: MLMap | undefined;
    let loaded = false;
    const timeout = setTimeout(() => { if (!loaded) { setMapError(true); track("map_error", { kind: "style" }); } }, 20_000);
    (async () => {
      const ml = await import("maplibre-gl");
      if (disposed || !box.current) return;
      ml.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      mlRef.current = ml;
      const dark = isDarkNow();
      const map = new ml.Map({
        container: box.current, style: dark ? STYLE_DARK : STYLE_LIGHT, center: BERLIN, zoom: 14, maxZoom: 20,
        attributionControl: false, pixelRatio: Math.min(window.devicePixelRatio || 1, 2), dragRotate: false, pitchWithRotate: false, touchPitch: false,
      });
      created = map;
      mapRef.current = map;
      map.touchZoomRotate.disableRotation();
      // the credit text is always visible in the panel below (OpenFreeMap, OpenStreetMap, Land Berlin)
      if (process.env.NODE_ENV !== "production") (window as unknown as { __map?: MLMap }).__map = map;
      map.on("error", () => { if (!loaded) { setMapError(true); track("map_error", { kind: "style" }); } });
      map.on("load", () => {
        loaded = true;
        const m = map;
        const empty = { type: "FeatureCollection" as const, features: [] };
        for (const id of ["streets", "lots", "machines", "bays", "you"]) m.addSource(id, { type: "geojson", data: empty, ...(id === "streets" ? { promoteId: "k", tolerance: 1.5 } : {}) });
        const label = m.getStyle().layers.find((l) => l.type === "symbol")?.id;
        if (dark) liftDarkBase(m);
        addStreetLayers(m, label, dark);
        for (const k of ["d", "e"] as const) { const img = bayImage(k); if (img) m.addImage(`bay-${k}`, img, { pixelRatio: 2 }); }
        // special bays sit under the P and machine markers; the invisible circle gives a 32 px tap target
        m.addLayer({ id: "bays", type: "symbol", source: "bays", minzoom: 17, layout: { "icon-image": ["concat", "bay-", ["get", "k"]], "icon-size": ["interpolate", ["linear"], ["zoom"], 17, 0.8, 20, 1.1], "icon-allow-overlap": true, "icon-ignore-placement": true } });
        m.addLayer({ id: "bays-hit", type: "circle", source: "bays", minzoom: 17, paint: { "circle-radius": 16, "circle-opacity": 0 } });
        m.addLayer({ id: "machines", type: "circle", source: "machines", minzoom: 16, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 16, 5, 19, 9], "circle-color": "#0f766e", "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
        m.addLayer({ id: "lots", type: "circle", source: "lots", minzoom: 14, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 14, 8, 18, 14], "circle-color": dark ? "#434a5a" : "#2b2f3a", "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 } });
        m.addLayer({ id: "lots-p", type: "symbol", source: "lots", minzoom: 14, layout: { "text-field": "P", "text-font": ["Noto Sans Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 14, 11, 18, 17], "text-allow-overlap": true }, paint: { "text-color": "#fff" } });
        m.addLayer({ id: "you-halo", type: "circle", source: "you", paint: { "circle-radius": 22, "circle-color": "#2563eb", "circle-opacity": 0.18 } });
        m.addLayer({ id: "you-dot", type: "circle", source: "you", paint: { "circle-radius": 8, "circle-color": "#2563eb", "circle-stroke-color": "#fff", "circle-stroke-width": 3 } });
        clearTimeout(timeout);
        setMapError(false);
        setReady(true);
        track("map_opened", {});
        void loadView();
        // "show on the map" from My places: open at that point instead of at the driver
        const asked = /^(-?\d+\.\d+),(-?\d+\.\d+)$/.exec(new URLSearchParams(window.location.search).get("at") ?? "");
        if (asked) {
          const lat = Number(asked[1]), lng = Number(asked[2]);
          m.jumpTo({ center: [lng, lat], zoom: 17 });
          void place(lat, lng, 60, "search");
        } else void locate(false);
      });
      map.on("moveend", () => void loadView());
      map.on("click", (e) => {
        if (driving.current) return;
        const hit = map.getLayer("bays-hit") ? map.queryRenderedFeatures(e.point, { layers: ["bays-hit"] })[0] : undefined;
        if (hit?.geometry.type === "Point") {
          const [lng, lat] = hit.geometry.coordinates as [number, number];
          track("map_special_bay_tapped", { kind: hit.properties?.k === "e" ? "ev" : "disabled" });
          void place(lat, lng);
        } else void place(e.lngLat.lat, e.lngLat.lng);
      });
    })();
    return () => {
      disposed = true;
      clearTimeout(timeout);
      clearTimeout(ahead.current);
      drawn.current = new StreetCells();
      markerRef.current?.remove();
      markerRef.current = null;
      created?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, [attempt, loadView, locate, place]);

  // ── data for the chosen time
  // while driving the colours are for this moment, whatever time was being looked at before
  const driveOn = drive.phase === "active" || drive.phase === "arrived";
  const at = useMemo(() => (now ? whenDate(now, driveOn ? 0 : whenIdx) : null), [now, whenIdx, driveOn]);
  const profile = useMemo(() => (ready ? profileStore.read() : {}), [ready]);
  const lots = useMemo(() => lotFeatures(cells), [cells]);
  const machines = useMemo(() => machineFeatures(cells), [cells]);
  const bays = useMemo(() => bayFeatures(cells), [cells]);

  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    const set = (id: string, features: unknown[]) => (m.getSource(id) as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features } as never);
    set("lots", lots);
    set("machines", machines);
    set("bays", bays);
  }, [ready, lots, machines, bays]);

  // the street lines: evaluate cell by cell in small slices (never one long task), and only send what changed
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready || !at) return;
    const me = ++job.current;
    const stale = () => job.current !== me || mapRef.current !== m;
    (async () => {
      const c = m.getCenter();
      const order = [...store.current.keys()].sort((a, b) => {
        const d = (h: string) => { const [la, ln] = geohashCenter(h); return (la - c.lat) ** 2 + (ln - c.lng) ** 2; };
        return d(a) - d(b);
      });
      for (const h of order) {
        const cell = store.current.get(h);
        if (!cell) continue;
        const lines: Line[] = [];
        let t0 = performance.now();
        for (const w of cell.ways) {
          lines.push(...wayLines.current.get(w, at, profile));
          if (performance.now() - t0 > 6) {
            await yieldMain();
            if (stale()) return;
            t0 = performance.now();
          }
        }
        while (m.isMoving()) { await new Promise<void>((r) => m.once("moveend", () => r())); if (stale()) return; }
        if (stale()) return;
        if (store.current.has(h)) applyDiff(drawn.current.diffCell(h, lines));
      }
    })();
  }, [ready, cells, at, profile, applyDiff]);

  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    (m.getSource("you") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: you ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [you.lng, you.lat] } }] : [] } as never);
  }, [ready, you]);

  // address search: wait for a pause in typing, then ask our server
  useEffect(() => {
    const q = query === picked ? "" : query.trim();
    if (q.length < 3) {
      const id = setTimeout(() => { setResults(null); setSearchErr(false); }, 0);
      return () => clearTimeout(id);
    }
    const ctl = new AbortController();
    const id = setTimeout(async () => {
      setSearching(true);
      setSearchErr(false);
      try {
        const r = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`, { signal: ctl.signal });
        if (!r.ok) throw new Error(String(r.status));
        let list = ((await r.json()) as { results: Place[] }).results;
        const wider = retryWithoutPostcode(q, list);
        if (wider) {
          const more = await fetch(`/api/geocode?q=${encodeURIComponent(wider)}`, { signal: ctl.signal });
          if (more.ok) list = [...((await more.json()) as { results: Place[] }).results.filter((x) => x.number), ...list];
        }
        setResults(list);
        if (!list.length) track("map_search", { outcome: "none", count: 0 });
      } catch {
        if (!ctl.signal.aborted) { setSearchErr(true); track("map_search", { outcome: "error", count: 0 }); }
      } finally {
        if (!ctl.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => { ctl.abort(); clearTimeout(id); };
  }, [query, picked]);

  const choose = (p: Place) => {
    // keep the chosen address in the search bar, so it can be corrected (a house number, say)
    const next = { street: p.street ?? p.title, number: p.number ?? "", postcode: p.postcode ?? "" };
    const text = composeAddress(next);
    setQuery(text);
    setPicked(text);
    setParts(next);
    setShowParts(true);
    (document.activeElement as HTMLElement | null)?.blur();
    setResults(null);
    (document.activeElement as HTMLElement | null)?.blur();
    mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom: 17, duration: 900 });
    track("map_search", { outcome: "picked", count: results?.length ?? 0 });
    void place(p.lat, p.lng, 90, "search");
  };

  // the saved car
  useEffect(() => {
    const m = mapRef.current, ml = mlRef.current;
    if (!m || !ml || !ready) return;
    if (!spot) { carRef.current?.remove(); carRef.current = null; return; }
    if (carRef.current) { carRef.current.setLngLat([spot.lng, spot.lat]); return; }
    const el = document.createElement("div");
    el.className = "car-pin";
    el.textContent = "P";
    carRef.current = new ml.Marker({ element: el }).setLngLat([spot.lng, spot.lat]).addTo(m);
  }, [ready, spot]);

  // ── the answer for the tapped place
  const panel = useMemo(() => {
    if (!selected || !at) return null;
    const near = nearestWays(cells, selected.lat, selected.lng, selected.r);
    const picked = near.filter((n, i) => i === 0 || n.way.n !== near[0].way.n).slice(0, 2);
    const machineList = nearestMachines(cells, selected.lat, selected.lng, 4);
    const machine = machineList[0];
    const garages = lots
      .filter((l) => l.properties.k !== "bay")
      .map((l) => ({ p: l.properties, d: distanceM(selected.lat, selected.lng, l.geometry.coordinates[1], l.geometry.coordinates[0]) }))
      .filter((g) => g.d <= 450)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
    return {
      streets: picked.map((n) => ({
        way: n.way, name: n.way.n, dist: n.distM, side: n.side,
        sides: answerSides(n.way, at, profile).sort((a, b) => (a.side === n.side ? -1 : b.side === n.side ? 1 : 0)),
        // what applies right now: that is what you save when you park
        nowSides: Object.fromEntries(answerSides(n.way, now ?? at, profile).map((a) => [a.side, a.verdict])) as Record<string, Verdict | null>,
      })),
      machine, machineList, garages,
      bay: showBays ? nearestBays(cells, selected.lat, selected.lng, 25)[0]?.bay : undefined,
    };
  }, [selected, cells, at, now, profile, lots, showBays]);

  // free or cheaper streets close by, when the place you looked at is not free at this time
  const alts = useMemo<Alt[]>(() => {
    const st = panel?.streets[0];
    const own = st?.sides[0];
    if (!panel || !at || !selected || !own) return [];
    return findAlternatives(cells, at, profile, selected, { cls: classify(own), eur: own.eur, wayId: st.way.id });
  }, [panel, cells, at, selected, profile]);

  // the official zone list (small file), loaded once a street with a zone is shown: tells which zones are new
  const hasZone = !!panel?.streets.some((s) => s.sides.some((a) => a.zone));
  useEffect(() => {
    if (!hasZone || zoneList.length) return;
    fetch("/parking/zones.json").then((r) => (r.ok ? r.json() : [])).then((z: ZoneRow[]) => setZoneList(Array.isArray(z) ? z : [])).catch(() => {});
  }, [hasZone, zoneList.length]);
  const todayISO = now ? localParts(now).date : "";

  // 24 h strips for the shown streets: Berlin day of the chosen time, both sides at once
  const dayISO = at ? localParts(at).date : null;
  const dayNow = now ? localParts(now).date : null;
  const dayMin = at ? localParts(at).minutes : 0;
  const timelines = useMemo(() => {
    if (!panel || !dayISO) return [];
    return panel.streets.map((s) => wayTimelines(s.way, dayISO, profile));
  }, [panel, dayISO, profile]);

  // one usage event per checked place, once its streets are known
  const checked = useRef<unknown>(null);
  useEffect(() => {
    if (!selected || !panel || !cells.length || checked.current === selected) return;
    checked.current = selected;
    const first = panel.streets[0];
    const own = first?.sides.find((a) => a.side === first.side) ?? first?.sides[0];
    track(
      "map_street_checked",
      { source: selected.src, found: !!first, status: own?.verdict?.status ?? "unclear", option: whenIdx },
      geohash(selected.lat, selected.lng, 7),
    );
  }, [selected, panel, cells, whenIdx]);

  /** Save the spot where you tapped, or at your exact position if you are standing right there. */
  const startPark = (verdict: Verdict) => {
    if (!selected) return;
    const here = you && distanceM(you.lat, you.lng, selected.lat, selected.lng) < 80 ? you : selected;
    setParkFor({ verdict, lat: here.lat, lng: here.lng });
  };

  // ── details card: close (button, swipe down on the header, Escape) and reopen
  useEffect(() => { openRef.current = detailsOpen; }, [detailsOpen]);
  const showCard = (!panel || detailsOpen) && drive.phase === "idle";
  const closeCard = useCallback((via: "button" | "swipe" | "escape") => { setDetailsOpen(false); track("map_details_closed", { via }); }, []);
  const reopenCard = () => { setDetailsOpen(true); track("map_details_reopened", {}); };
  useEffect(() => {
    if (!panel || !detailsOpen || parkFor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (e.target as HTMLElement | null)?.closest?.("input, textarea")) return;
      closeCard("escape");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel, detailsOpen, parkFor, closeCard]);
  const dragStart = (e: React.TouchEvent) => { drag.current = e.touches[0].clientY; sheet.current?.setAttribute("data-drag", "1"); };
  const dragMove = (e: React.TouchEvent) => {
    if (drag.current === null || !sheet.current) return;
    sheet.current.style.transform = `translate3d(0, ${Math.max(0, e.touches[0].clientY - drag.current)}px, 0)`;
  };
  const dragEnd = (e: React.TouchEvent) => {
    const start = drag.current;
    drag.current = null;
    const el = sheet.current;
    if (!el || start === null) return;
    el.removeAttribute("data-drag");
    el.style.transform = "";
    if (e.changedTouches[0].clientY - start > 60) closeCard("swipe");
  };

  // what other drivers found here (only shown once enough have answered)
  const placeId = panel?.streets[0]?.way.id;
  useEffect(() => {
    if (!placeId) { const id = setTimeout(() => { setStats(null); setCommunity(null); setUsual(null); }, 0); return () => clearTimeout(id); }
    const ctl = new AbortController();
    fetch(`/api/outcomes?place=${encodeURIComponent(placeId)}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { stats: { n: number; yes: number } | null } | null) => setStats(j?.stats ?? null))
      .catch(() => {});
    fetch(`/api/reports?place=${encodeURIComponent(placeId)}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { counts: ReportCounts | null; usual: "easy" | "hard" | null } | null) => { setCommunity(j?.counts ?? null); setUsual(j?.usual ?? null); setReported(false); })
      .catch(() => {});
    return () => ctl.abort();
  }, [placeId]);

  // an earlier search that ended in driving on: ask now, when the driver is not driving
  useEffect(() => {
    if (!ready) return;
    const p = readPending(Date.now());
    if (!p) return;
    clearPending();
    const id = setTimeout(() => setLate({ place: p.place, side: p.side, waitedS: p.waitedS, via: "left", name: p.name }), 2500);
    return () => clearTimeout(id);
  }, [ready]);

  // "save this place": kept on the device, the home page reports zone changes there
  const savedHere = selected ? places.find((p) => distanceM(p.lat, p.lng, selected.lat, selected.lng) < 30) : undefined;
  const toggleSaved = () => {
    if (!selected || !panel) return;
    if (savedHere) return placesStore.write(places.filter((p) => p.id !== savedHere.id));
    if (places.length >= MAX_PLACES) return;
    placesStore.write([...places, { id: crypto.randomUUID(), label: panel.streets[0]?.name ?? t.unnamed, lat: selected.lat, lng: selected.lng, zone: zoneAt(cells, selected.lat, selected.lng) }]);
    track("place_saved", {});
  };

  const goDrive = () => {
    if (!selected || !panel) return;
    const st = panel.streets[0];
    void drive.preview({ lat: selected.lat, lng: selected.lng, place: st?.way.id ?? null, side: st?.side ?? null, name: st?.name ?? t.unnamed });
  };

  const T = tv.verdict;
  const swatch = (c: ParkClass) => (
    <span className="swatch" data-dash={c === "free_assumed" || c === "unclear" || c === "none" ? 1 : 0} style={{ ["--c" as string]: CLASS_COLOR[c] }} aria-hidden />
  );

  const clearSearch = () => { setQuery(""); setPicked(null); setParts(EMPTY_PARTS); setShowParts(false); };
  const editPart = (key: keyof AddressParts, value: string) => {
    const next = { ...parts, [key]: value };
    setParts(next);
    setQuery(composeAddress(next));
    setPicked(null);
  };
  const shown = results && rankResults(results, parts).slice(0, 5);
  const navigating = drive.phase === "active" || drive.phase === "arrived";
  // while driving only the route is drawn; parking colours come back for the last stretch, when looking for a space
  const lastStretch = drive.phase === "arrived" || (drive.phase === "active" && nearGoal(drive.left?.m ?? null, you, drive.target));
  const quietMap = navigating && !lastStretch;
  const showHead = drive.phase === "active" && lastStretch;
  // parking along the road ahead, from the same lines the map draws
  const [parkAhead, setParkAhead] = useState<Ahead[]>([]);
  useEffect(() => {
    if (!showHead || !at || !you || !drive.route) return; // the strip is only drawn while showHead
    const lines: Line[] = [];
    for (const c of cells) for (const w of c.ways) lines.push(...wayLines.current.get(w, at, profile));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- derived from the street lines held in a ref, which render may not read
    setParkAhead(bothSides(merge(parkingAhead(lines, drive.route.coords, you))));
  }, [showHead, at, you, drive.route, cells, profile]);
  // what drivers reported about the streets just ahead (only live ones matter on the strip)
  const [aheadFlags, setAheadFlags] = useState<Record<string, LiveTag | undefined>>({});
  const aheadIds = showHead ? [...new Set(parkAhead.slice(0, 3).map((a) => a.key.slice(0, -1)))].join(",") : "";
  useEffect(() => {
    if (!aheadIds) return;
    const ctl = new AbortController();
    void fetchReports(aheadIds.split(","), ctl.signal).then((by) => {
      const f: Record<string, LiveTag | undefined> = {};
      for (const a of parkAhead.slice(0, 3)) {
        const c = by[a.key.slice(0, -1)];
        f[a.key] = c?.closed ? "closed" : c?.full ? "full" : c?.found ? "found" : undefined;
      }
      setAheadFlags(f);
    });
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch when the set of streets ahead changes, not on every metre
  }, [aheadIds]);
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    const show = (ids: string[], on: boolean) => ids.forEach((id) => { if (m.getLayer(id)) m.setLayoutProperty(id, "visibility", on ? "visible" : "none"); });
    show(["casing", "solid", "lots", "lots-p"], !quietMap && !onlyMine);
    show(["none", "dash", "chk", "machines"], !navigating && !onlyMine);
    show(["bays", "bays-hit"], !navigating && showBays && !onlyMine);
    streetsForDriving(m, navigating);
    show(["you-halo", "you-dot"], !navigating); // the car arrow marks the position
    const width = (near: number, far: number) => ["interpolate", ["linear"], ["zoom"], 12, near, 18, far] as never;
    if (m.getLayer("route-line")) m.setPaintProperty("route-line", "line-width", navigating ? width(6, 16) : width(4, 9));
    if (m.getLayer("route-casing")) m.setPaintProperty("route-casing", "line-width", navigating ? width(10, 23) : width(7, 14));
  }, [ready, quietMap, navigating, showBays, onlyMine]);
  // the white pin marks the destination for the whole drive
  useEffect(() => {
    if (navigating && drive.target) markerRef.current?.setLngLat([drive.target.lng, drive.target.lat]);
  }, [navigating, drive.target]);
  // how tall the driving footer is, so the map credit stays visible above it
  const dockRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dock = dockRef.current, host = dock?.parentElement;
    if (!dock || !host) return;
    const watch = new ResizeObserver(() => host.style.setProperty("--dock-h", `${dock.offsetHeight}px`));
    watch.observe(dock);
    return () => { watch.disconnect(); host.style.removeProperty("--dock-h"); };
  }, [navigating]);
  // the favourites and recent spots as markers; a tap shows what applies there at the chosen time
  useEffect(() => {
    const m = mapRef.current, ml = mlRef.current;
    for (const pin of minePins.current) pin.remove();
    minePins.current = [];
    if (!m || !ml || !ready || navigating) return;
    const add = (lat: number, lng: number, kind: "fav" | "recent", label: string) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = `mine-pin mine-pin--${kind}`;
      el.textContent = kind === "fav" ? "★" : "";
      el.setAttribute("aria-label", label || (kind === "fav" ? PLACES[lang].favourites : PLACES[lang].mapRecent));
      el.addEventListener("click", (ev) => { ev.stopPropagation(); void place(lat, lng, 45, "tap"); });
      minePins.current.push(new ml.Marker({ element: el }).setLngLat([lng, lat]).addTo(m));
    };
    if (mine.fav) for (const p of places) add(p.lat, p.lng, "fav", p.label);
    if (mine.recent) for (const p of recentPins(history, mine.fav ? places : [])) add(p.lat, p.lng, "recent", p.label);
    return () => { for (const pin of minePins.current) pin.remove(); minePins.current = []; };
  }, [ready, navigating, mine.fav, mine.recent, places, history, lang, place]);
  // a drive ended by hand before arriving can be picked up again for half an hour
  const [resume, setResume] = useState<Resume | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the phone's storage, which render may not
    if (drive.phase === "idle") setResume(readResume());
  }, [drive.phase]);
  // the legal limit of the road we are on (only where OpenStreetMap has it)
  const [speed, setSpeed] = useState<{ kmh: number; caption: string } | null>(null);
  const speedMisses = useRef(0);
  const speedRoute = drive.route;
  useEffect(() => {
    if (drive.phase !== "active" || !you) return;
    let off = false;
    void loadSpeedCell(speedCellOf(you.lat, you.lng)).then((ways) => {
      if (off) return;
      // the phone's fix can be 20-30 m off the road: look up from the point on the route, which is where the car is drawn
      const at = speedRoute ? onRoad(speedRoute.coords, you.lat, you.lng, null, 45) : you;
      const course = speedRoute ? roadBearing(speedRoute.coords, at.lat, at.lng) : null;
      const hit = limitHere(ways, at.lat, at.lng, course, new Date());
      if (hit) { speedMisses.current = 0; setSpeed({ kmh: hit.limit.kmh, caption: hit.limit.hasTimed ? timedCaption(hit.rec) : "" }); }
      else if (++speedMisses.current >= 4) setSpeed(null); // a short gap (a junction) keeps the last sign
    });
    return () => { off = true; };
  }, [drive.phase, you, speedRoute]);
  useEffect(() => {
    try {
      const saved = JSON.parse(safeLocal.getItem("di.mapMine") ?? "null") as typeof mine | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the phone's storage, which render may not
      if (saved) setMine({ fav: !!saved.fav, recent: !!saved.recent, only: !!saved.only });
    } catch { /* ignore a damaged value */ }
  }, []);
  const setMineSaved = (next: typeof mine) => { setMine(next); safeLocal.setItem("di.mapMine", JSON.stringify(next)); track("map_mine_filter", { fav: next.fav, recent: next.recent, only: next.only }); };
  // spoken turns, off until the driver switches them on
  const [voice, setVoice] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the phone's storage, which render may not
    setVoice(safeLocal.getItem("di.voice") === "1");
  }, []);
  const said = useRef(new Set<string>());
  useEffect(() => {
    if (drive.phase !== "active") { said.current.clear(); return; }
    if (!voice || drive.rerouting || typeof speechSynthesis === "undefined") return;
    const text = voiceCue(drive.turn, said.current, lang);
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "de" ? "de-DE" : "en-GB";
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }, [voice, drive.phase, drive.turn, drive.rerouting, lang]);
  const toggleVoice = () => {
    const on = !voice;
    setVoice(on);
    safeLocal.setItem("di.voice", on ? "1" : "0");
    if (!on && typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  };
  const endDrive = () => {
    if (drive.phase === "active" && !lastStretch && drive.target) saveResume(drive.target); else clearResume();
    // ending near the destination usually means parking: show the rules of the street you are on
    const parking = lastStretch && you;
    drive.end("button");
    if (parking) void place(you.lat, you.lng, 45, "locate");
  };
  const arriveAt = now && drive.left ? new Date(now.getTime() + drive.left.s * 1000).toLocaleTimeString(lang === "de" ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) : "";

  return (
    <div className="mapview" data-parts={showParts} data-nav={navigating} data-head={showHead}>
      <div ref={box} className="map-canvas" aria-label={t.title} />

      <div className="map-top">
        <div className="row" style={{ gap: 8 }}>
          <Link href={`/${lang}`} className="btn btn--icon map-btn" aria-label={back}><Icon.Back size={18} /></Link>
          <h1 className="sr-only">{t.title}</h1>
          <label className="map-search">
            <Icon.Search size={17} />
            <input
              type="search" value={query} placeholder={t.search} aria-label={t.search}
              autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
              onChange={(e) => { setQuery(e.target.value); setPicked(null); setParts(splitAddress(e.target.value)); if (!e.target.value) setShowParts(false); }}
              onKeyDown={(e) => { if (e.key === "Enter" && shown?.[0]) choose(shown[0]); if (e.key === "Escape") clearSearch(); }}
            />
            {query && <button type="button" className="map-search-x" aria-label={t.clear} onClick={clearSearch}><Icon.Close size={14} /></button>}
          </label>
          <button className="btn btn--icon map-btn map-btn--locate" onClick={() => void locate()} aria-label={t.locate} title={t.locate} disabled={!ready}><Icon.Locate size={26} /></button>
        </div>
        {showParts && (
          <div className="map-parts" role="group" aria-label={NAV[lang].parts}>
            {(["street", "number", "postcode"] as const).map((k) => (
              <label key={k} className={`map-part map-part--${k}`}>
                <span>{NAV[lang][k]}</span>
                <input value={parts[k]} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
                  inputMode={k === "postcode" ? "numeric" : "text"} maxLength={k === "street" ? 60 : k === "number" ? 8 : 5}
                  onChange={(e) => editPart(k, e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && shown?.[0]) choose(shown[0]); }} />
              </label>
            ))}
          </div>
        )}
        {query !== picked && query.trim().length >= 3 && (
          <div className="map-results" role="listbox" aria-label={t.search}>
            {searching && !results && <div className="small map-result-note">{t.searching}</div>}
            {searchErr && <div className="small map-result-note">{t.searchError}</div>}
            {results?.length === 0 && !searchErr && <div className="small map-result-note">{t.noResults}</div>}
            {shown?.map((p) => (
              <button key={`${p.lat},${p.lng},${p.title}`} role="option" aria-selected={false} className="map-result" onClick={() => choose(p)}>
                <Icon.Pin size={16} />
                <span><b>{p.title}</b><small>{p.sub}</small></span>
              </button>
            ))}
          </div>
        )}
        <div className="map-chips" role="group" aria-label={t.when[0]}>
          {spot && (
            <button className="pill pill--car" onClick={() => mapRef.current?.flyTo({ center: [spot.lng, spot.lat], zoom: Math.max(mapRef.current.getZoom(), 17) })}>
              <b className="pmark" aria-hidden>P</b> {t.myCar}
            </button>
          )}
          <button className="pill pill--bays" aria-pressed={showBays} onClick={() => setShowBays((v) => !v)}>
            <BaySymbol kind="d" size={14} /> {t.baysChip}
          </button>
          {resume && drive.phase === "idle" && (
            <button className="pill pill--car" onClick={() => { clearResume(); void drive.preview(resume); }}>↩ {fmt(t.driveResume, { name: resume.name })}</button>
          )}
          <button className="pill" aria-pressed={mine.fav} onClick={() => setMineSaved({ ...mine, fav: !mine.fav })}>★ {PLACES[lang].mapFav}</button>
          <button className="pill" aria-pressed={mine.recent} onClick={() => setMineSaved({ ...mine, recent: !mine.recent })}>{PLACES[lang].mapRecent}</button>
          {(mine.fav || mine.recent) && (
            <button className="pill" aria-pressed={mine.only} title={PLACES[lang].mapOnlyHint} onClick={() => setMineSaved({ ...mine, only: !mine.only })}>{PLACES[lang].mapOnly}</button>
          )}
          {t.when.map((label, i) => (
            <button key={label} className="pill" aria-pressed={whenIdx === i} onClick={() => { setWhenIdx(i); track("map_time_changed", { option: i }); }}>{label}</button>
          ))}
        </div>
      </div>

      <div className="map-legend" data-open={legendOpen}>
        <button className="map-legend-head" onClick={() => { if (!legendOpen) track("map_legend_opened", {}); setLegendOpen((o) => !o); }} aria-expanded={legendOpen}>{t.legendTitle}</button>
        {legendOpen && (
          <ul>
            {LEGEND.map((c) => <li key={c}>{swatch(c)}{t.legend[c]}</li>)}
            <li><span className="swatch swatch--check" aria-hidden />{t.legendCheck}</li>
            <li><BaySymbol kind="d" size={16} />{t.legendDisabled}</li>
            <li><BaySymbol kind="e" size={16} />{t.legendEv}</li>
          </ul>
        )}
      </div>

      {!ready && !mapError && <div className="map-status" role="status"><span className="spinner" /> {t.loading}</div>}
      {mapError && (
        <div className="map-status map-status--err" role="alert">
          {t.mapError}
          <button className="btn btn--soft" onClick={() => { setMapError(false); setAttempt((a) => a + 1); }}>{t.retry}</button>
        </div>
      )}

      <div className="map-sheet" ref={sheet} data-open={showCard} inert={!showCard} role="region" aria-label={t.reopen}>
        {panel && (
          <div className="map-sheet-head" onTouchStart={dragStart} onTouchMove={dragMove} onTouchEnd={dragEnd} onTouchCancel={dragEnd}>
            <span className="map-sheet-grip" aria-hidden />
            <button type="button" className="map-sheet-x" aria-label={t.closeCard} onClick={() => closeCard("button")}><Icon.Close size={18} /></button>
          </div>
        )}
        <div className="map-sheet-body">
        {dayISO && holidayNotice(dayISO, lang) && <p className="small zone-note" role="status">{holidayNotice(dayISO, lang)}</p>}
        {zoomedOut && <p className="small">{t.zoomIn}</p>}
        {outside && !zoomedOut && <p className="small">{t.outside}</p>}
        {dataError && (
          <p className="small">{t.mapError} <button className="linklike" onClick={() => void loadView()}>{t.retry}</button></p>
        )}
        {!panel && !zoomedOut && !outside && <p className="small">{locDenied ? t.locDenied : t.hint}</p>}

        {panel && at && (
          <div className="stack" style={{ gap: 12 }}>
            <div className="row drive-row" style={{ flexWrap: "wrap" }}>
              <button type="button" className="btn drive-btn drive-btn--go" onClick={goDrive}><Icon.Route size={16} /> {t.drive}</button>
              <button type="button" className="btn btn--soft drive-btn" aria-pressed={!!savedHere} disabled={!savedHere && places.length >= MAX_PLACES} onClick={toggleSaved}>
                {savedHere ? "★" : "☆"} {savedHere ? PLACES[lang].saved : places.length >= MAX_PLACES ? PLACES[lang].full : PLACES[lang].save}
              </button>
              {stats && <span className="small grow">{fmt(t.outStats, { y: stats.yes, n: stats.n })}</span>}
            </div>
            {(community || usual) && (
              <div className="community small" role="note">
                {community?.closed && <p className="zone-note" style={{ margin: 0 }}>⚠ {PLACES[lang].community.closed}</p>}
                {community?.full && <p className="zone-note" style={{ margin: 0 }}>⚠ {PLACES[lang].community.full}</p>}
                {community?.found && <p style={{ margin: 0 }}>✓ {PLACES[lang].community.found}</p>}
                {usual && <p style={{ margin: 0 }}>{usual === "easy" ? PLACES[lang].community.usualEasy : PLACES[lang].community.usualHard}</p>}
                {community?.sign && <p className="zone-note" style={{ margin: 0 }}>⚠ {fmt(PLACES[lang].community.sign, { n: community.sign })}</p>}
                {community?.machine && <p className="zone-note" style={{ margin: 0 }}>⚠ {fmt(PLACES[lang].community.machine, { n: community.machine })}</p>}
                {(community?.easy || community?.hard) && <p style={{ margin: 0 }}>{fmt(PLACES[lang].community.spots, { easy: community.easy ?? 0, hard: community.hard ?? 0 })}</p>}
              </div>
            )}
            <div className="quick-report">
              <span className="small">{reported ? PLACES[lang].report.thanks : PLACES[lang].report.title}</span>
              {!reported && (
                <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                  {(["found", "full", "closed"] as const).map((tag) => (
                    <button key={tag} type="button" className="pill pill--btn" onClick={() => {
                      setReported(true);
                      void sendReports(panel.streets[0].way.id, null, [tag]);
                      track("report_shared", { tags: 1 });
                    }}>{PLACES[lang].report[tag]}</button>
                  ))}
                </div>
              )}
              {!reported && <small className="muted">{PLACES[lang].report.hint}</small>}
            </div>
            {panel.bay && (
              <div className="small row" style={{ gap: 8 }}>
                <BaySymbol kind={panel.bay.k} size={18} />
                <span className="grow">
                  {[
                    panel.bay.k === "d" ? t.bayDisabled : t.bayEv,
                    panel.bay.c && panel.bay.c > 1 ? fmt(t.spaces, { n: panel.bay.c }) : null,
                    panel.bay.k === "d" ? t.bayDisabledNote : null,
                  ].filter(Boolean).join(" · ")}
                </span>
              </div>
            )}
            {panel.streets.length === 0 && <p className="small">{t.noStreet}</p>}
            {panel.streets.map((s, i) => (
              <section key={i} className="stack" style={{ gap: 8 }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span>
                    <strong className="h3">{s.name ?? t.unnamed}</strong>
                    {s.dist > 40 && <span className="small" style={{ color: "var(--muted)" }}> · {fmt(t.streetAway, { m: Math.round(s.dist) })}</span>}
                  </span>
                  {at !== now && <span className="small">{at.toLocaleTimeString(lang === "de" ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })}</span>}
                </div>
                {(() => {
                  const zn = zoneNotice(zoneList, s.sides.find((a) => a.zone)?.zone, todayISO);
                  if (!zn) return null;
                  const d = new Date(`${zn.date}T12:00:00Z`).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
                  return <p className="small zone-note">{fmt(zn.kind === "new" ? t.zoneNew : t.zoneSoon, { z: s.sides.find((a) => a.zone)?.zone ?? "", d })}</p>;
                })()}
                {s.sides.map((a) => {
                  const c = classify(a);
                  const d = a.verdict ? describeVerdict(a.verdict, "parking_sign", lang, at, T) : null;
                  const nv = s.nowSides[a.side];
                  const parkable = nv && (nv.status === "allowed" || nv.status === "allowed_conditions") ? nv : null;
                  const price = c === "paid" ? eurText(a.eur, lang) : null;
                  const details = a.verdict
                    ? [
                        ...a.verdict.requirements.map((r) => requirementLabel(r, tv.req, lang)),
                        ...(price ? [fmt(t.price, { eur: price })] : []),
                        ...(a.verdict.nextChange ? [fmt(T.changesAt, { time: smartTime(lang, a.verdict.nextChange.at, at) })] : []),
                      ]
                    : [];
                  const wh = explainSide(a, at, lang, now ?? at);
                  const W = WHY[lang];
                  const hasRule = !a.noSpaceMapped && (!!a.verdict || !!a.weak);
                  const rentalKind = a.weak ? null : c === "ban" || c === "residents" || c === "paid" ? c : null;
                  const notes = [
                    a.noSpaceMapped && t.noSpace,
                    !a.noSpaceMapped && !a.verdict && !a.weak && t.separate,
                    a.assumedFree && t.assumed,
                    a.conflict && (wh.conflict ?? t.conflict),
                  ].filter(Boolean) as string[];
                  return (
                    <div key={a.side} className="side-row" style={{ ["--c" as string]: CLASS_COLOR[c] }}>
                      {swatch(c)}
                      <div className="grow">
                        <div className="side-head">
                          <span className="small" style={{ fontWeight: 600 }}>
                            {a.side === "l" ? t.left : t.right}{a.side === s.side ? ` · ${t.here}` : ""}
                            {a.zone ? ` · ${fmt(t.zone, { zone: a.zone })}` : ""}
                          </span>
                          {parkable && (
                            <button className="park-btn" onClick={() => startPark(parkable)}>
                              <Icon.Pin size={14} /> {t.parkHere}
                            </button>
                          )}
                        </div>
                        {d && a.verdict && (
                          <>
                            <div style={{ fontWeight: 650, fontSize: 16 }}>
                              {d.headline}
                              {d.sub && !(c === "paid" && !a.verdict.leaveBy) ? <span className="small" style={{ fontWeight: 400 }}> · {d.sub}</span> : null}
                            </div>
                          </>
                        )}
                        {a.weak && (
                          <div style={{ fontWeight: 650, fontSize: 16 }}>{T.unclear}<span className="small" style={{ fontWeight: 400 }}> · {T.unclearSub}</span></div>
                        )}
                        {wh.text && <div className="small why"><b>{W.why}:</b> {wh.text}</div>}
                        {d && a.verdict && details.length > 0 && <div className="small" style={{ color: "var(--muted)" }}>{details.join(" · ")}</div>}
                        {c === "paid" && a.verdict?.requirements.some((r) => r.type === "ticket") && (
                          <PayExplainer lang={lang} source="map" eur={a.eur?.length ? Math.max(...a.eur) : undefined} machine={panel.machine && panel.machine.distM < 300 ? fmt(t.machine, { m: Math.round(panel.machine.distM) }) : null} />
                        )}
                        {a.verdict?.discTime && <DiscHelper lang={lang} time={a.verdict.discTime} source="map" />}
                        {notes.map((n) => <div key={n} className="small" style={{ color: "var(--muted)" }}>{n}</div>)}
                        {hasRule && !wh.conflict && <div className="small why-src">{W.source}: {wh.source}</div>}
                        {rentalKind && <RentalNote lang={lang} kind={rentalKind} />}
                        {(() => {
                          const segs: Segment[] | undefined = timelines[i]?.[a.side];
                          if (!segs || !isInformative(segs)) return null;
                          const day = dayISO === dayNow ? t.dayToday : t.dayTomorrow;
                          const label = summarize(segs, day, (k) => t.legendWord[k], t.otherwise, t.allDay);
                          return (
                            <div className="tl">
                              <span className="tl-day small">{day}</span>
                              <div className="tl-bar" role="img" aria-label={label}>
                                {segs.map((g) => <i key={g.from} style={{ left: `${(g.from / 14.4).toFixed(3)}%`, width: `${((g.to - g.from) / 14.4).toFixed(3)}%`, background: CLASS_COLOR[g.cls] }} />)}
                                <b className="tl-now" style={{ left: `${(dayMin / 14.4).toFixed(3)}%` }} />
                              </div>
                              <div className="tl-ticks" aria-hidden>{["00", "06", "12", "18", "24"].map((h) => <span key={h}>{h}</span>)}</div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </section>
            ))}

            {panel.machine && panel.machine.distM < 300 && (
              <div className="small row" style={{ gap: 8 }}><span className="swatch swatch--dot" style={{ ["--c" as string]: "#0f766e" }} aria-hidden />{fmt(t.machine, { m: Math.round(panel.machine.distM) })}</div>
            )}
            {panel.streets.some((st) => st.sides.some((a) => a.verdict?.requirements.some((r) => r.type === "ticket"))) && (
              <MachineHelp lang={lang} machines={panel.machineList.map((m) => ({ distM: m.distM }))} />
            )}
            {alts.length > 0 && (
              <div className="stack" style={{ gap: 4 }}>
                <span className="eyebrow">{t.altTitle}</span>
                {alts.map((a) => {
                  const hhmm = (iso: string) => new Date(iso).toLocaleTimeString(lang === "de" ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
                  const n = a.name ?? t.altNoName, m = a.distM;
                  const num = (v: number) => v.toLocaleString(lang === "de" ? "de-DE" : "en-GB", { minimumFractionDigits: v % 1 ? 2 : 0 });
                  const text = a.kind === "cheaper" ? fmt(t.altCheaper, { n, m, e: num(a.eur ?? 0), o: num(a.ownEur ?? 0) })
                    : a.kind === "unmapped" ? fmt(t.altUnmapped, { n, m })
                    : a.until ? fmt(t.altFreeUntil, { n, m, t: hhmm(a.until) })
                    : fmt(whenIdx === 0 ? t.altFree : t.altFreeAt, { n, m });
                  return (
                    <button key={`${a.wayId}${a.side}${a.kind}`} type="button" className="alt-row small" onClick={() => {
                      track("map_alternative_tapped", { kind: a.kind });
                      mapRef.current?.flyTo({ center: [a.lng, a.lat], zoom: Math.max(mapRef.current.getZoom(), 17), duration: 700 });
                      void place(a.lat, a.lng, 30, "tap");
                    }}>
                      <span className="swatch swatch--dot" style={{ ["--c" as string]: CLASS_COLOR[a.kind === "cheaper" ? "paid" : a.kind === "unmapped" ? "free_assumed" : "free"] }} aria-hidden />
                      <span className="grow">{text}</span>
                      <Icon.Chevron size={14} />
                    </button>
                  );
                })}
              </div>
            )}
            {panel.garages.length > 0 && (
              <div className="stack" style={{ gap: 4 }}>
                <span className="eyebrow">{t.garages}</span>
                {panel.garages.slice(0, 2).map((g) => (
                  <div key={String(g.p.id)} className="small row" style={{ gap: 8 }}>
                    <span className="swatch swatch--dot" style={{ ["--c" as string]: "#1d4ed8" }} aria-hidden />
                    <span className="grow">{String(g.p.n) || (g.p.k === "garage" ? t.garage : t.carPark)}{Number(g.p.cap) ? ` · ${fmt(t.spacesTotal, { n: Number(g.p.cap) })}` : ""}</span>
                    <span>{Number(g.p.mh) ? `${fmt(t.maxHeight, { h: Number(g.p.mh).toLocaleString(lang === "de" ? "de-DE" : "en-GB") })} · ` : ""}{Math.round(g.d)} m</span>
                  </div>
                ))}
              </div>
            )}
            <div className="row" style={{ gap: 10 }}>
              <Link href={`/${lang}/scan`} className="btn btn--primary grow" style={{ height: 48, fontSize: 15 }}><Icon.Camera size={16} /> {t.scan}</Link>
            </div>
          </div>
        )}
        <p className="small" style={{ color: "var(--muted)", margin: "10px 0 0" }}>{t.credit}</p>
        </div>
      </div>

      {panel && !detailsOpen && drive.phase === "idle" && (
        <>
          <button type="button" className="map-reopen" onClick={reopenCard} aria-label={`${t.reopen}${panel.streets[0]?.name ? ` · ${panel.streets[0].name}` : ""}`}>
            <Icon.Chevron size={18} />
            <span>{t.reopen}{panel.streets[0]?.name ? ` · ${panel.streets[0].name}` : ""}</span>
          </button>
          <p className="map-credit">{t.creditShort}</p>
        </>
      )}

      {navigating && ready && <Compass map={mapRef} lang={lang} label={WALK[lang].compass} onClick={drive.toggleNorth} />}
      {(drive.phase === "loading" || drive.phase === "preview") && (
        <div className="drive-bar" role="region" aria-live="polite" aria-label={t.drive}>
          {drive.phase === "loading" && <div className="row" style={{ gap: 10 }}><span className="spinner" /> <span>{t.driveRoute}</span></div>}
          {drive.phase === "preview" && (
            <>
              {drive.error ? (
                <p className="small" style={{ margin: 0 }}>{drive.error === "loc" ? t.driveNeedLoc : t.driveNoRoute}</p>
              ) : drive.left && (
                <div className="stack" style={{ gap: 2 }}>
                  <strong className="drive-eta">{formatMin(drive.left.s)} · {formatKm(drive.left.m, lang)}</strong>
                  <span className="small" style={{ color: "var(--muted)" }}>{drive.target?.name} · {t.driveNoTraffic}</span>
                </div>
              )}
              {!drive.error && <p className="small" style={{ margin: 0 }}>{NAV[lang].safety}</p>}
              <div className="row" style={{ gap: 10 }}>
                {!drive.error && <button className="btn btn--primary grow" onClick={() => { clearSearch(); drive.start(); }}>{t.driveStart}</button>}
                <button className="btn btn--soft" aria-label={t.closeCard} onClick={() => drive.end("button")}><Icon.Close size={16} /></button>
              </div>
            </>
          )}
        </div>
      )}
      {showHead && <ParkHead lang={lang} items={parkAhead} flags={aheadFlags} />}
      {navigating && (
        <div className="dp-dock" ref={dockRef}>
          <div className="nav-float">
            {drive.phase === "active" && (
              <span className="speed-box">
                {speed && (
                  <span className="speed-sign" role="img" aria-label={`${PANEL[lang].speedLimit} ${speed.kmh}`}><b>{speed.kmh}</b>{speed.caption && <small>{speed.caption}</small>}</span>
                )}
                <span className="speed-now" data-over={!!speed && drive.kmh !== null && drive.kmh > speed.kmh}><b>{drive.kmh ?? "--"}</b><small>km/h</small></span>
              </span>
            )}
            {drive.phase === "active" && drive.street && <span className="nav-street">{drive.street}</span>}
            <div className="nav-side">
              {!drive.following && drive.phase === "active" && <button className="btn nav-chip" onClick={drive.recentre}>{NAV[lang].recentre}</button>}
              {drive.phase === "active" && typeof speechSynthesis !== "undefined" && (
                <button className="btn nav-chip" aria-pressed={voice} onClick={toggleVoice}>{voice ? "🔊" : "🔇"} {voice ? PANEL[lang].voiceOn : PANEL[lang].voiceOff}</button>
              )}
            </div>
          </div>
          {lastStretch && <ParkKey lang={lang} />}
          <DrivePanel
            lang={lang}
            phase={drive.phase === "arrived" ? "arrived" : "active"}
            turn={drive.turn}
            destName={drive.target?.name ?? ""}
            left={drive.left}
            arriveAt={arriveAt}
            rerouting={drive.rerouting}
            offRouteText={t.driveOff}
            keepOnText={drive.wakeSupported ? null : t.driveKeepOn}
            onEnd={endDrive}
          />
        </div>
      )}

      {drive.prompt && <ArrivalPrompt t={t} ctx={drive.prompt} onClose={drive.closePrompt} />}
      {late && drive.phase === "idle" && <ArrivalPrompt t={t} ctx={late} onClose={() => setLate(null)} />}

      {parkFor && (
        <ParkSheet
          lang={lang}
          verdict={parkFor.verdict}
          at={{ lat: parkFor.lat, lng: parkFor.lng }}
          temporary={false}
          t={{ park: tv.park, remind: tv.remind, verdict: tv.verdict, install: tv.install }}
          onClose={() => setParkFor(null)}
        />
      )}
    </div>
  );
}
