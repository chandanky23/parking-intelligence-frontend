"use client";
/** Places the driver saved on this device, to be told when parking management changes there. Nothing leaves the phone. */
import { createStore } from "./store";
import type { SavedPlace } from "@/lib/osm/places";

export const MAX_PLACES = 20;
const NONE: SavedPlace[] = [];
export const placesStore = createStore<SavedPlace[]>("di.places", NONE);
