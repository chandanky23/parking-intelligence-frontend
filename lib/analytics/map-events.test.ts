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
  it("accepts the details card events with a known way of closing only", () => {
    for (const via of ["button", "swipe", "escape"]) expect(EVENT_SCHEMAS.map_details_closed.safeParse({ via }).success).toBe(true);
    expect(EVENT_SCHEMAS.map_details_closed.safeParse({ via: "tap" }).success).toBe(false);
    expect(EVENT_SCHEMAS.map_details_closed.parse({ via: "swipe", street: "Holzmarktstraße", lat: 52.5 })).toEqual({ via: "swipe" });
    expect(EVENT_SCHEMAS.map_details_reopened.parse({ street: "x" })).toEqual({});
  });
  it("accepts the pay explainer event and rejects unknown sources", () => {
    expect(EVENT_SCHEMAS.pay_explainer_opened.safeParse({ source: "map" }).success).toBe(true);
    expect(EVENT_SCHEMAS.pay_explainer_opened.safeParse({ source: "result" }).success).toBe(true);
    expect(EVENT_SCHEMAS.pay_explainer_opened.safeParse({ source: "park" }).success).toBe(true);
    expect(EVENT_SCHEMAS.pay_explainer_opened.safeParse({ source: "other" }).success).toBe(false);
    expect(EVENT_SCHEMAS.map_why_opened.safeParse({ kind: "ban" }).success).toBe(true);
    expect(EVENT_SCHEMAS.map_why_opened.safeParse({ kind: "x" }).success).toBe(false);
  });
  it("reject out-of-range values and drop anything extra (no search text or coordinates can slip in)", () => {
    expect(EVENT_SCHEMAS.map_time_changed.safeParse({ option: 9 }).success).toBe(false);
    expect(EVENT_SCHEMAS.map_search.safeParse({ outcome: "typed", count: 1 }).success).toBe(false);
    const parsed = EVENT_SCHEMAS.map_search.parse({ outcome: "none", count: 0, query: "Ritterstraße 12", lat: 52.5 });
    expect(parsed).toEqual({ outcome: "none", count: 0 });
  });
});

describe("alternative events", () => {
  it("accepts only the three kinds", () => {
    for (const kind of ["free", "cheaper", "unmapped"]) expect(EVENT_SCHEMAS.map_alternative_tapped.safeParse({ kind }).success).toBe(true);
    expect(EVENT_SCHEMAS.map_alternative_tapped.safeParse({ kind: "other" }).success).toBe(false);
  });
  it("accepts the help and proof events, with kinds only and no photo or place data", () => {
    expect(EVENT_SCHEMAS.machine_help_opened.parse({ street: "x" })).toEqual({});
    expect(EVENT_SCHEMAS.disc_help_opened.safeParse({ source: "map" }).success).toBe(true);
    expect(EVENT_SCHEMAS.disc_help_opened.safeParse({ source: "park" }).success).toBe(false);
    expect(EVENT_SCHEMAS.proof_added.parse({ kind: "machine", photo: "data:image/jpeg;base64,xx", lat: 52.5 })).toEqual({ kind: "machine" });
    expect(EVENT_SCHEMAS.proof_added.safeParse({ kind: "selfie" }).success).toBe(false);
    expect(EVENT_SCHEMAS.proof_shared.safeParse({ how: "download" }).success).toBe(true);
  });
});
