import { describe, expect, it } from "vitest";
import { voiceCue } from "./voice";
import type { Turn } from "./nav";

const turn = (inM: number, extra: Partial<Turn> = {}): Turn => ({ type: "turn", modifier: "right", name: "Hauptstraße", exit: null, at: [13.4, 52.5], inM, then: null, ...extra });

describe("voiceCue", () => {
  it("is quiet while the turn is far", () => expect(voiceCue(turn(800), new Set(), "en")).toBeNull());
  it("announces once far and once near", () => {
    const said = new Set<string>();
    expect(voiceCue(turn(320), said, "en")).toBe("In 300 metres, turn right onto Hauptstraße");
    expect(voiceCue(turn(300), said, "en")).toBeNull();
    expect(voiceCue(turn(80), said, "en")).toBe("Turn right onto Hauptstraße");
    expect(voiceCue(turn(60), said, "en")).toBeNull();
  });
  it("skips the far call when the near one was already said", () => {
    const said = new Set<string>();
    voiceCue(turn(80), said, "en");
    expect(voiceCue(turn(150), said, "en")).toBeNull();
  });
  it("speaks German and the arrival", () => {
    expect(voiceCue(turn(200), new Set(), "de")).toBe("In 200 Metern Rechts abbiegen in die Hauptstraße");
    expect(voiceCue(turn(40, { type: "arrive", name: "" }), new Set(), "en")).toBe("You have arrived");
  });
});
