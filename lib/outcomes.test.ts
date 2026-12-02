import { describe, expect, it } from "vitest";
import { MIN_ANSWERS, OUTCOME, summarize } from "./outcomes";

const ok = { place: "w4615603", side: "l", found: "yes", via: "prompt", waitedS: 130 };

describe("outcome schema", () => {
  it("accepts a minimal and a full answer", () => {
    expect(OUTCOME.safeParse(ok).success).toBe(true);
    expect(OUTCOME.safeParse({ ...ok, found: "no", spotsSeen: "few", reason: "full", kind: "car", note: "  too many delivery vans " }).success).toBe(true);
  });
  it("rejects bad ids, long notes and unknown values", () => {
    expect(OUTCOME.safeParse({ ...ok, place: "../etc" }).success).toBe(false);
    expect(OUTCOME.safeParse({ ...ok, note: "x".repeat(141) }).success).toBe(false);
    expect(OUTCOME.safeParse({ ...ok, found: "maybe" }).success).toBe(false);
    expect(OUTCOME.safeParse({ ...ok, waitedS: -1 }).success).toBe(false);
    expect(OUTCOME.safeParse({ ...ok, lat: 52.5 }).success).toBe(true); // extra keys are dropped, never stored
    expect(OUTCOME.parse({ ...ok, lat: 52.5 })).not.toHaveProperty("lat");
  });
});

describe("summarize", () => {
  it("says nothing before there are enough answers", () => {
    expect(summarize(Array.from({ length: MIN_ANSWERS - 1 }, () => ({ found: "yes" })))).toBeNull();
  });
  it("counts the yes answers", () => {
    const rows = [{ found: "yes" }, { found: "yes" }, { found: "no" }, { found: "yes" }, { found: "no" }];
    expect(summarize(rows)).toEqual({ n: 5, yes: 3 });
  });
});
