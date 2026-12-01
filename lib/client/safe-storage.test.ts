import { afterEach, describe, expect, it, vi } from "vitest";
import { safeStorage } from "./safe-storage";

const mem = (): Storage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: () => null, length: 0 } as Storage;
};

describe("safeStorage", () => {
  it("passes through to a working storage", () => {
    const real = mem();
    const s = safeStorage(() => real);
    s.setItem("a", "1");
    expect(real.getItem("a")).toBe("1");
    expect(s.getItem("a")).toBe("1");
    s.removeItem("a");
    expect(s.getItem("a")).toBeNull();
  });

  it("does not throw when merely accessing the storage object throws, and keeps values in memory", () => {
    const s = safeStorage(() => { throw new DOMException("denied", "SecurityError"); });
    expect(s.getItem("a")).toBeNull();
    expect(() => s.setItem("a", "1")).not.toThrow();
    expect(s.getItem("a")).toBe("1");
    expect(() => s.removeItem("a")).not.toThrow();
    expect(s.getItem("a")).toBeNull();
    expect(() => s.clear()).not.toThrow();
  });

  it("does not throw when getItem/setItem throw (quota, blocked)", () => {
    const bad = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); }, removeItem() { throw new Error("x"); }, clear() { throw new Error("x"); } } as unknown as Storage;
    const s = safeStorage(() => bad);
    s.setItem("k", "v");
    expect(s.getItem("k")).toBe("v");
    expect(() => { s.removeItem("k"); s.clear(); }).not.toThrow();
  });
});

describe("profile store with a throwing window.localStorage", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("reads the fallback and keeps writes in memory instead of throwing", async () => {
    const win = {} as Record<string, unknown>;
    Object.defineProperty(win, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } });
    Object.defineProperty(win, "sessionStorage", { get() { throw new DOMException("denied", "SecurityError"); } });
    Object.assign(win, { addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("window", win);
    const { profileStore } = await import("./store");
    expect(profileStore.read()).toEqual({});
    expect(() => profileStore.write({ ev: true })).not.toThrow();
    expect(profileStore.read()).toEqual({ ev: true });
  });
});
