import { describe, expect, it } from "vitest";
import { addVisit, endVisit, MAX_HISTORY, parkedMinutes, type Visit } from "./history";

const v = (id: string): Visit => ({ id, lat: 52.5, lng: 13.4, parkedAt: "2026-12-04T10:00:00.000Z", endedAt: null, street: null, zone: null });

describe("parking history", () => {
  it("puts the newest first, without duplicates, and keeps at most the limit", () => {
    expect(addVisit(addVisit([v("a")], v("b")), v("a")).map((x) => x.id)).toEqual(["a", "b"]);
    let list: Visit[] = [];
    for (let i = 0; i < MAX_HISTORY + 5; i++) list = addVisit(list, v(String(i)));
    expect(list).toHaveLength(MAX_HISTORY);
    expect(list[0].id).toBe(String(MAX_HISTORY + 4));
  });
  it("knows the duration only after parking was ended, and ends it once", () => {
    expect(parkedMinutes(v("a"))).toBeNull();
    const once = endVisit([v("a")], "a", "2026-12-04T11:30:00.000Z");
    expect(parkedMinutes(endVisit(once, "a", "2026-12-05T11:30:00.000Z")[0])).toBe(90);
  });
});

import { cleanTags, tagVisit } from "./history";
describe("tags", () => {
  const base = { id: "a", lat: 1, lng: 2, parkedAt: "2026-12-01T10:00:00Z", endedAt: null, street: null, zone: null };
  it("keeps known tags once and never both easy and hard", () => {
    expect(cleanTags(["easy", "hard", "ticket", "ticket", "bogus"])).toEqual(["easy", "ticket"]);
  });
  it("stores tags and a trimmed, capped note, and clears them again", () => {
    const l = tagVisit([base], "a", ["sign"], `  ${"x".repeat(200)}  `);
    expect(l[0].tags).toEqual(["sign"]);
    expect(l[0].note).toHaveLength(140);
    expect(tagVisit(l, "a", [], "   ")[0]).toEqual(base);
  });
});
