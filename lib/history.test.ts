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
