import { describe, expect, it } from "vitest";
import { PAY } from "./pay";

describe("pay content", () => {
  it("has the same number of steps in both languages, 3 to 5, none empty or too long", () => {
    expect(PAY.de.steps.length).toBe(PAY.en.steps.length);
    expect(PAY.en.steps.length).toBeGreaterThanOrEqual(3);
    expect(PAY.en.steps.length).toBeLessThanOrEqual(5);
    for (const l of ["de", "en"] as const) {
      for (const s of [PAY[l].title, PAY[l].source, ...PAY[l].steps]) expect(s.trim().length).toBeGreaterThan(0);
      for (const s of PAY[l].steps) expect(s.length).toBeLessThanOrEqual(120);
    }
  });
});
