import { beforeEach, describe, expect, it } from "vitest";

const store = new Map<string, string>();
Object.defineProperty(globalThis, "window", { value: { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear() } }, configurable: true });

const { savePending, readPending, clearPending, MIN_AGE_MS, MAX_AGE_MS } = await import("./pending");
const base = { place: "w1", side: "l" as const, name: "Holzmarktstraße", waitedS: 30 };

describe("pending outcome", () => {
  beforeEach(() => store.clear());
  it("is not asked about right away", () => {
    savePending({ ...base, at: 1_000_000 });
    expect(readPending(1_000_000 + MIN_AGE_MS - 1)).toBeNull();
    expect(readPending(1_000_000 + MIN_AGE_MS)?.place).toBe("w1");
  });
  it("is dropped when too old", () => {
    savePending({ ...base, at: 1_000_000 });
    expect(readPending(1_000_000 + MAX_AGE_MS + 1)).toBeNull();
    expect(readPending(1_000_000 + MIN_AGE_MS)).toBeNull();
  });
  it("ignores empty places and clears", () => {
    savePending({ ...base, place: "", at: 1 });
    expect(readPending(Date.now())).toBeNull();
    savePending({ ...base, at: 1 });
    clearPending();
    expect(readPending(Date.now())).toBeNull();
  });
  it("survives broken stored data", () => {
    store.set("di.pendingOutcome", "{nope");
    expect(readPending(Date.now())).toBeNull();
  });
});
