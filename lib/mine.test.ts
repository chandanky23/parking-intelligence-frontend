import { describe, expect, it } from "vitest";
import { recentPins } from "./mine";
import type { Visit } from "./history";

const v = (id: string, lat: number, lng: number, street: string | null = null): Visit => ({ id, lat, lng, parkedAt: "2026-12-01T10:00:00Z", endedAt: null, street, zone: null });

describe("recentPins", () => {
  it("keeps newest first and each place once", () => {
    const r = recentPins([v("a", 52.5, 13.4, "A-Str"), v("b", 52.50001, 13.40001), v("c", 52.51, 13.41)], []);
    expect(r.map((x) => x.id)).toEqual(["a", "c"]);
    expect(r[0].label).toBe("A-Str");
  });
  it("skips spots that are already favourites", () => {
    expect(recentPins([v("a", 52.5, 13.4), v("c", 52.51, 13.41)], [{ lat: 52.50001, lng: 13.4 }]).map((x) => x.id)).toEqual(["c"]);
  });
  it("stops at the limit", () => {
    const many = Array.from({ length: 30 }, (_, i) => v(`v${i}`, 52.5 + i * 0.01, 13.4));
    expect(recentPins(many, [])).toHaveLength(20);
  });
});
