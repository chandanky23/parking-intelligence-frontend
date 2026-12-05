/** Which way the top of the screen points, from the phone's compass. Pure; the readings never leave the phone. */
export interface OrientationLike { webkitCompassHeading?: number; alpha?: number | null; absolute?: boolean }

export function screenHeading(e: OrientationLike, screenAngle: number): number | null {
  // iOS gives a compass heading for the top of the device; elsewhere only an "absolute" alpha (counter-clockwise) is north-based
  const device = typeof e.webkitCompassHeading === "number" && e.webkitCompassHeading >= 0 ? e.webkitCompassHeading
    : e.absolute && typeof e.alpha === "number" ? 360 - e.alpha : null;
  return device === null ? null : (((device + screenAngle) % 360) + 360) % 360;
}

const NAMES = { de: ["N", "NO", "O", "SO", "S", "SW", "W", "NW"], en: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] };
export const cardinal = (deg: number, lang: "de" | "en") => NAMES[lang][Math.round((((deg % 360) + 360) % 360) / 45) % 8];

/** Smallest angle between two headings. */
export const turnedBy = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
