"use client";
import type { Map as MLMap } from "maplibre-gl";

export const STYLE_LIGHT = "https://tiles.openfreemap.org/styles/positron";
export const STYLE_DARK = "https://tiles.openfreemap.org/styles/dark";
/** OpenFreeMap's dark style is near-black everywhere, so roads, buildings and names vanish beside the bright parking lines. Lift the base map's greys (the parking lines stay as they are). */
const DARK_BASE: Record<string, [string, string][]> = {
  background: [["background-color", "#20232a"]],
  landuse_residential: [["fill-color", "#252830"]],
  landuse_park: [["fill-color", "#27352d"]],
  landcover_wood: [["fill-color", "#27352d"]],
  water: [["fill-color", "#17283a"]],
  waterway: [["line-color", "#17283a"]],
  building: [["fill-color", "#30343d"], ["fill-outline-color", "#454a55"]],
  highway_path: [["line-color", "#5a606c"]],
  highway_minor: [["line-color", "#575d69"]],
  highway_major_casing: [["line-color", "#6b7280"]],
  highway_major_inner: [["line-color", "#4a505b"]],
  highway_major_subtle: [["line-color", "#4a505b"]],
  highway_motorway_casing: [["line-color", "#6b7280"]],
  highway_motorway_subtle: [["line-color", "#4a505b"]],
  railway: [["line-color", "#5a606c"]],
  railway_minor: [["line-color", "#5a606c"]],
  railway_transit: [["line-color", "#5a606c"]],
  highway_name_other: [["text-color", "#c4c8d0"], ["text-halo-color", "#15171c"]],
  highway_name_motorway: [["text-color", "#c4c8d0"], ["text-halo-color", "#15171c"]],
  water_name: [["text-color", "#8aa4bd"], ["text-halo-color", "#15171c"]],
};
export function liftDarkBase(map: MLMap) {
  for (const [id, props] of Object.entries(DARK_BASE)) {
    if (!map.getLayer(id)) continue;
    for (const [k, v] of props) map.setPaintProperty(id, k as "background-color", v);
  }
  for (const id of ["place_other", "place_suburb", "place_village", "place_town", "place_city", "place_city_large"]) {
    if (!map.getLayer(id)) continue;
    map.setPaintProperty(id, "text-color", "#c4c8d0");
    map.setPaintProperty(id, "text-halo-color", "#15171c");
  }
}

