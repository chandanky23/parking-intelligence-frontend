import { describe, expect, it } from "vitest";
import { dropList, KEEP_DAYS, MAX_PROOFS } from "./proof";

const day = 86_400_000;
const now = Date.parse("2026-12-04T12:00:00Z");
const at = (daysAgo: number) => new Date(now - daysAgo * day).toISOString();

describe("proof retention", () => {
  it("drops photos older than the keep time and keeps younger ones", () => {
    const items = [{ id: "new", takenAt: at(1) }, { id: "edge", takenAt: at(KEEP_DAYS - 0.5) }, { id: "old", takenAt: at(KEEP_DAYS + 1) }];
    expect(dropList(items, now)).toEqual(["old"]);
  });
  it("keeps only the newest MAX_PROOFS", () => {
    const items = Array.from({ length: MAX_PROOFS + 3 }, (_, i) => ({ id: `p${i}`, takenAt: at(i * 0.1) }));
    const gone = dropList(items, now);
    expect(gone.length).toBe(3);
    expect(gone).toEqual([`p${MAX_PROOFS}`, `p${MAX_PROOFS + 1}`, `p${MAX_PROOFS + 2}`]);
  });
  it("nothing to drop when empty", () => expect(dropList([], now)).toEqual([]));
});
