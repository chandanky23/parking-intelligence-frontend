import { describe, expect, it } from "vitest";
import { composeAddress, rankResults, retryWithoutPostcode, splitAddress } from "./address";

describe("address parts", () => {
  it("composes only what is filled in", () => {
    expect(composeAddress({ street: "Holzmarktstraße", number: "10", postcode: "10179" })).toBe("Holzmarktstraße 10, 10179");
    expect(composeAddress({ street: "Holzmarktstraße", number: "", postcode: "10179" })).toBe("Holzmarktstraße, 10179");
    expect(composeAddress({ street: "", number: "", postcode: "" })).toBe("");
  });
  it("splits typed text", () => {
    expect(splitAddress("Holzmarktstraße 10, 10179 Berlin")).toEqual({ street: "Holzmarktstraße", number: "10", postcode: "10179" });
    expect(splitAddress("Ritterstr. 12a")).toEqual({ street: "Ritterstr.", number: "12a", postcode: "" });
    expect(splitAddress("Straße des 17. Juni 135")).toEqual({ street: "Straße des 17. Juni", number: "135", postcode: "" });
    expect(splitAddress("10969")).toEqual({ street: "", number: "", postcode: "10969" });
  });
  it("puts the typed house number, then the postcode, first", () => {
    const list = [{ postcode: "10179", n: 1 }, { postcode: "10243", number: "25", n: 2 }, { postcode: "10243", n: 3 }];
    expect(rankResults(list, { street: "x", number: "25", postcode: "10179" }).map((r) => r.n)).toEqual([2, 1, 3]);
    expect(rankResults(list, { street: "x", number: "", postcode: "10243" }).map((r) => r.n)).toEqual([2, 3, 1]);
  });
  it("searches again without the postcode only when the number was not found", () => {
    expect(retryWithoutPostcode("Holzmarktstraße 25, 10179", [{}])).toBe("Holzmarktstraße 25");
    expect(retryWithoutPostcode("Holzmarktstraße 25, 10179", [{ number: "25" }])).toBeNull();
    expect(retryWithoutPostcode("Holzmarktstraße, 10179", [])).toBeNull();
  });
});
