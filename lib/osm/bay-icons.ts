/** Symbols for the special-bay markers, drawn on a 24×24 grid. Shared by the map (canvas Path2D) and the legend (SVG). */
export interface BayIcon { color: string; /** filled shape */ fill: string; /** round-capped line shape */ line: string }

export const BAY_ICON: Record<"d" | "e", BayIcon> = {
  // wheelchair user: head, back + seat + leg, arm, wheel
  d: { color: "#0369a1", fill: "M10 2.6a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 1 0 0-3.8z", line: "M10 8v6.5h5.5l2.8 5M10 11.2h5M7.2 11.8a5 5 0 1 0 8 5.6" },
  // lightning bolt
  e: { color: "#15803d", fill: "M13.6 2 5.4 13.4h5.4L9.9 22l8.7-12H13z", line: "" },
};
