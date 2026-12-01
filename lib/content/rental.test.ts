import { describe, expect, it } from "vitest";
import { RENTAL } from "./rental";

describe("rental disclosure wording", () => {
  it("does not claim that no car-sharing exception exists; says a sign may allow it", () => {
    for (const lang of ["de", "en"] as const) {
      const all = [RENTAL[lang].ban, ...RENTAL[lang].points].join(" ");
      expect(all).not.toMatch(/Wer ein Fahrzeug|whoever drives|steht dort nicht|name no exception|keine Ausnahme/i);
      expect(RENTAL[lang].ban).toMatch(/Zusatzzeichen|additional sign/);
      expect(RENTAL[lang].ban).toMatch(/Schild vor Ort|sign on site/);
    }
  });
});
