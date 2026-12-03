import { describe, expect, it } from "vitest";
import { resolveTheme, isThemePref, THEME_BOOT } from "./theme";

describe("theme", () => {
  it("follows the phone only on system", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
  it("rejects unknown stored values", () => {
    expect(isThemePref("dark")).toBe(true);
    expect(isThemePref("blue")).toBe(false);
    expect(isThemePref(null)).toBe(false);
  });
  it("the boot script is valid JavaScript", () => {
    expect(() => new Function(THEME_BOOT)).not.toThrow();
  });
});
