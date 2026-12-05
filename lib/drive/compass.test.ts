import { describe, expect, it } from "vitest";
import { cardinal, screenHeading, turnedBy } from "./compass";

describe("compass", () => {
  it("reads iOS and absolute Android values, corrected for a turned screen", () => {
    expect(screenHeading({ webkitCompassHeading: 90 }, 0)).toBe(90);
    expect(screenHeading({ webkitCompassHeading: 300 }, 90)).toBe(30);
    expect(screenHeading({ absolute: true, alpha: 90 }, 0)).toBe(270);
    expect(screenHeading({ absolute: false, alpha: 90 }, 0)).toBeNull();
    expect(screenHeading({}, 0)).toBeNull();
  });
  it("names directions in both languages", () => {
    expect(cardinal(0, "en")).toBe("N");
    expect(cardinal(92, "de")).toBe("O");
    expect(cardinal(-45, "en")).toBe("NW");
  });
  it("measures across north", () => {
    expect(turnedBy(359, 3)).toBe(4);
    expect(turnedBy(10, 200)).toBe(170);
  });
});
