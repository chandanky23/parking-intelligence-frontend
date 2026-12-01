import { describe, expect, it } from "vitest";
import { markSeen, shouldShow, SPLASH_KEY, type KV } from "./splash";

const mem = (): KV & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const throwing: KV = {
  getItem() { throw new Error("denied"); },
  setItem() { throw new Error("denied"); },
};

describe("splash", () => {
  it("shows on first visit, not after markSeen", () => {
    const l = mem(), s = mem();
    expect(shouldShow(l, s)).toBe(true);
    expect(markSeen(l, s)).toBe(true);
    expect(l.m.get(SPLASH_KEY)).toBe("1");
    expect(shouldShow(l, s)).toBe(false);
  });
  it("respects an existing local flag", () => {
    const l = mem();
    l.setItem(SPLASH_KEY, "1");
    expect(shouldShow(l, mem())).toBe(false);
  });
  it("falls back to sessionStorage when localStorage throws", () => {
    const s = mem();
    expect(shouldShow(throwing, s)).toBe(true);
    expect(markSeen(throwing, s)).toBe(true);
    expect(shouldShow(throwing, s)).toBe(false);
  });
  it("does not throw when all storage is unavailable or null", () => {
    expect(shouldShow(throwing, throwing)).toBe(true);
    expect(markSeen(throwing, throwing)).toBe(false);
    expect(shouldShow(null, null)).toBe(true);
    expect(markSeen(null)).toBe(false);
  });
});
