import { describe, expect, it } from "vitest";
import { parsePhoton } from "./geocode";

const f = (properties: Record<string, string>, c: [number, number] = [13.4, 52.5]) => ({ geometry: { coordinates: c }, properties });

describe("parsePhoton", () => {
  it("keeps Berlin only, builds title and subtitle, swaps to lat/lng", () => {
    const r = parsePhoton({ features: [
      f({ name: "Alexanderplatz", district: "Mitte", postcode: "10178", city: "Berlin", state: "Berlin" }, [13.413, 52.521]),
      f({ street: "Hauptstraße", housenumber: "1", postcode: "14471", city: "Potsdam", state: "Brandenburg" }),
      f({ street: "Ritterstraße", housenumber: "12", district: "Kreuzberg", postcode: "10969", city: "Berlin", state: "Berlin" }),
    ] });
    expect(r).toHaveLength(2);
    expect(r[0]).toEqual({ title: "Alexanderplatz", sub: "Mitte, 10178 Berlin", lat: 52.521, lng: 13.413, postcode: "10178" });
    expect(r[1].title).toBe("Ritterstraße 12");
  });
  it("accepts results that only carry city=Berlin (no state field), as Photon often returns", () => {
    const r = parsePhoton({ features: [f({ name: "Oranienplatz", district: "Kreuzberg", city: "Berlin" }, [13.4157, 52.5022]), f({ name: "Dorfplatz", city: "Potsdam" })] });
    expect(r).toHaveLength(1);
    expect(r[0].sub).toBe("Kreuzberg, Berlin");
  });
  it("drops duplicates and results without a name, and survives bad input", () => {
    const a = f({ name: "Rathaus", city: "Berlin", state: "Berlin" });
    expect(parsePhoton({ features: [a, a, f({ state: "Berlin" })] })).toHaveLength(1);
    expect(parsePhoton(null)).toEqual([]);
    expect(parsePhoton({ features: [{ properties: { name: "x", state: "Berlin" } }] })).toEqual([]);
  });
});
