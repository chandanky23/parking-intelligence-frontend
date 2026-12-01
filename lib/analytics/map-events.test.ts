import { describe, expect, it } from "vitest";
import { EVENT_SCHEMAS } from "./events";

describe("map events", () => {
  it("accept the shapes the map sends", () => {
    expect(EVENT_SCHEMAS.map_opened.safeParse({}).success).toBe(true);
    expect(EVENT_SCHEMAS.map_street_checked.safeParse({ source: "search", found: true, status: "allowed_conditions", option: 2 }).success).toBe(true);
    expect(EVENT_SCHEMAS.map_search.safeParse({ outcome: "picked", count: 5 }).success).toBe(true);
    expect(EVENT_SCHEMAS.park_here.safeParse({ status: "allowed", hasLimit: false, source: "map" }).success).toBe(true);
  });
  it("accepts the special bay event with a known kind only", () => {
    expect(EVENT_SCHEMAS.map_special_bay_tapped.safeParse({ kind: "disabled" }).success).toBe(true);
    expect(EVENT_SCHEMAS.map_special_bay_tapped.safeParse({ kind: "ev" }).success).toBe(true);
    expect(EVENT_SCHEMAS.map_special_bay_tapped.safeParse({ kind: "loading" }).success).toBe(false);
    expect(EVENT_SCHEMAS.map_special_bay_tapped.parse({ kind: "ev", lat: 52.5 })).toEqual({ kind: "ev" });
  });
  it("accepts the pay explainer event and rejects unknown sources", () => {
    expect(EVENT_SCHEMAS.pay_explainer_opened.safeParse({ source: "map" }).success).toBe(true);
    expect(EVENT_SCHEMAS.pay_explainer_opened.safeParse({ source: "result" }).success).toBe(true);
    expect(EVENT_SCHEMAS.pay_explainer_opened.safeParse({ source: "park" }).success).toBe(true);
    expect(EVENT_SCHEMAS.pay_explainer_opened.safeParse({ source: "other" }).success).toBe(false);
  });
  it("reject out-of-range values and drop anything extra (no search text or coordinates can slip in)", () => {
    expect(EVENT_SCHEMAS.map_time_changed.safeParse({ option: 9 }).success).toBe(false);
    expect(EVENT_SCHEMAS.map_search.safeParse({ outcome: "typed", count: 1 }).success).toBe(false);
    const parsed = EVENT_SCHEMAS.map_search.parse({ outcome: "none", count: 0, query: "Ritterstraße 12", lat: 52.5 });
    expect(parsed).toEqual({ outcome: "none", count: 0 });
  });
});
