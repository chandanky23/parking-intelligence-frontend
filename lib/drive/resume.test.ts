import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Map<string, string>();
vi.mock("@/lib/client/safe-storage", () => ({ safeLocal: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) } }));
import { clearResume, readResume, RESUME_MS, saveResume } from "./resume";

const t = { lat: 52.5, lng: 13.4, place: null, side: null, name: "Winterfeldtstraße" };
beforeEach(() => mem.clear());

describe("resume", () => {
  it("returns a recent drive", () => { saveResume(t, 1000); expect(readResume(2000)?.name).toBe("Winterfeldtstraße"); });
  it("forgets it after 30 minutes", () => { saveResume(t, 1000); expect(readResume(1000 + RESUME_MS + 1)).toBeNull(); expect(mem.size).toBe(0); });
  it("can be cleared and survives garbage", () => { saveResume(t, 1000); clearResume(); expect(readResume(1500)).toBeNull(); mem.set("di.resumeDrive", "{oops"); expect(readResume(1500)).toBeNull(); });
});
