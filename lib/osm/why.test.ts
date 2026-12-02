import { describe, expect, it } from "vitest";
import { berlinToDate as at } from "@/lib/rules/time";
import type { Regulation, TimeWindow } from "@/lib/rules/types";
import { answerSides, type SideRec } from "./query";
import { conflictLine, explainSide, formatWindows } from "./why";

const wed = (hhmm: string) => at("2026-12-02", hhmm);
const mofr = (from: string, to: string): TimeWindow[] => [{ days: ["mo", "tu", "we", "th", "fr"], from, to }];
const why = (rec: Partial<SideRec> & { r: Regulation[] }, when = wed("12:00"), lang: "de" | "en" = "en") =>
  explainSide(answerSides({ id: "w", g: "", s: [{ d: "l", t: "lane", ...rec }] }, when)[0], when, lang);

describe("formatWindows", () => {
  it("joins consecutive days and reads 00:00-24:00 as all day", () => {
    expect(formatWindows([...mofr("09:00", "20:00"), { days: ["sa"], from: "09:00", to: "18:00" }], "en")).toBe("Mon-Fri 09:00-20:00; Sat 09:00-18:00");
    expect(formatWindows([{ days: ["mo", "tu", "we", "th", "fr", "sa", "su"], from: "00:00", to: "24:00" }], "de")).toBe("Mo-So ganztägig");
  });
});

describe("explainSide: one reason per regulation kind", () => {
  it("no stopping", () => {
    expect(why({ r: [{ kind: "no_stopping" }] }).text).toBe("Stopping is not allowed here (according to the map data). Applies: all day.");
    expect(why({ r: [{ kind: "no_stopping" }] }, wed("12:00"), "de").text).toContain("Halten ist hier nicht erlaubt");
  });
  it("no parking: plain wording, no sign name and no 3-minute claim (a generic OSM tag is not Zeichen 286)", () => {
    for (const lang of ["en", "de"] as const) {
      for (const kind of ["no_parking", "no_stopping"] as const) {
        const t = why({ r: [{ kind }] }, wed("12:00"), lang).text!;
        expect(t).not.toMatch(/Haltverbot|3 Min|drei Min|three min|at most|höchstens|not even|auch kurz|Zeichen/i);
      }
    }
    expect(why({ r: [{ kind: "no_parking" }] }).text).toContain("Parking is not allowed here");
  });
  it("loading only", () => {
    expect(why({ r: [{ kind: "loading_only", when: mofr("08:00", "16:00") }] }).text).toContain("Loading zone");
  });
  it("residents only with zone", () => {
    expect(why({ r: [{ kind: "residents_only", permitZone: "29" }] }).text).toBe("Only for residents with a permit (zone 29). Applies: all day.");
    expect(why({ r: [{ kind: "residents_only", permitZone: "29" }] }, wed("12:00"), "de").text).toBe("Nur für Anwohner mit Parkausweis (Zone 29). Gilt: ganztägig.");
  });
  it("disabled only", () => {
    expect(why({ r: [{ kind: "disabled_only" }] }).text).toContain("disabled");
  });
  it("allowed and paid sides get no reason", () => {
    expect(why({ r: [] }).text).toBeNull();
    expect(why({ r: [{ kind: "paid" }] }).text).toBeNull();
  });
});

describe("explainSide: applies now or later", () => {
  const rec = { r: [{ kind: "no_parking" as const, when: mofr("07:00", "19:00") }] };
  it("says when it applies and that it is in effect now", () => {
    const t = why(rec, wed("10:00")).text!;
    expect(t).toContain("Applies: Mon-Fri 07:00-19:00. In effect now.");
  });
  it("a side that is not red at this time has no reason; the reason names the hours when asked about the rule itself", () => {
    expect(why(rec, wed("21:00")).text).toBeNull();
    // the same rule seen from a side that is red for another reason keeps the hours text
    const a = answerSides({ id: "w", g: "", s: [{ d: "l", t: "lane", ...rec }] }, wed("10:00"))[0];
    expect(explainSide(a, wed("21:00"), "en").text).toContain("Not in effect at this time.");
    expect(explainSide(a, wed("10:00"), "de").text).toContain("Jetzt in Kraft.");
  });
});

describe("explainSide: now versus a selected time", () => {
  const rec = { r: [{ kind: "no_parking" as const, when: mofr("07:00", "19:00") }] };
  it("says 'in effect now' only for the current time", () => {
    const a = answerSides({ id: "w", g: "", s: [{ d: "l", t: "lane", ...rec }] }, wed("10:00"))[0];
    expect(explainSide(a, wed("10:00"), "en", wed("10:00")).text).toContain("In effect now.");
    const later = explainSide(a, wed("10:00"), "en", wed("08:00")).text!;
    expect(later).not.toContain("now");
    expect(later).toContain("In effect at this time.");
  });
  it("lists several windows of the same days once", () => {
    expect(formatWindows([...mofr("06:00", "13:00"), ...mofr("19:00", "20:00")], "en")).toBe("Mon-Fri 06:00-13:00, 19:00-20:00");
  });
});

describe("explainSide: weak evidence and sources", () => {
  it("private parking is described as not for public use, not as a ban", () => {
    const x = why({ t: "bay", r: [], u: ["access=private"] });
    expect(x.text).toContain("private or customers only");
    expect(x.text).toContain("not a confirmed parking ban");
    expect(x.kind).toBe("private");
  });
  it("a loading zone without hours that contradicts the official data", () => {
    const x = why({ r: [{ kind: "loading_only" }], x: 2, ro: mofr("09:00", "20:00"), oz: "14" });
    expect(x.kind).toBe("loading_hours");
    expect(x.text).toContain("gives no hours");
    expect(x.conflict).toBe("OpenStreetMap says: loading only, free of charge. The official Berlin zone data says: paid parking Mon-Fri 09:00-20:00 (zone 14). Check the sign on site.");
    expect(x.source).toBe("OpenStreetMap and official Berlin zone data");
  });
  it("a weak side never says 'we show the stricter one'; private + fee=no does not say 'free of charge'", () => {
    const x = why({ t: "bay", r: [], u: ["access=private"], x: 2, ro: mofr("09:00", "20:00") });
    expect(x.conflict).not.toContain("stricter");
    expect(x.conflict).not.toContain("free of charge");
    expect(x.conflict).toContain("private or customers only");
    const no = why({ t: "bay", r: [], u: ["access=no"] });
    expect(no.text).toContain("not open to the public");
  });
  it("different paid hours: both versions are named, in German too", () => {
    const rec = { r: [{ kind: "paid" as const, when: mofr("09:00", "22:00") }], x: 1 as const, ro: mofr("09:00", "20:00"), z: "14" };
    const a = answerSides({ id: "w", g: "", s: [{ d: "l", t: "lane", ...rec }] }, wed("12:00"))[0];
    expect(conflictLine(a, "en")).toContain("OpenStreetMap says: paid parking Mon-Fri 09:00-20:00.");
    expect(conflictLine(a, "en")).toContain("says: paid parking Mon-Fri 09:00-22:00 (zone 14)");
    expect(conflictLine(a, "de")).toContain("OpenStreetMap sagt: kostenpflichtig Mo-Fr 09:00-20:00.");
    expect(conflictLine(a, "de")).toContain("Prüfe das Schild vor Ort.");
  });
  it("OSM without hours: we show the official hours", () => {
    const rec = { r: [{ kind: "paid" as const, when: mofr("09:00", "22:00") }], x: 1 as const };
    const a = answerSides({ id: "w", g: "", s: [{ d: "l", t: "lane", ...rec }] }, wed("12:00"))[0];
    expect(conflictLine(a, "en")).toContain("paid parking, no hours given");
    expect(conflictLine(a, "en")).toContain("We show the official hours.");
  });
  it("source is OpenStreetMap alone when no official data is involved", () => {
    expect(why({ r: [{ kind: "no_stopping" }] }).source).toBe("OpenStreetMap");
    expect(why({ r: [{ kind: "no_stopping" }] }, wed("12:00"), "de").source).toBe("OpenStreetMap");
  });
});

describe("formatWindows with Advent Saturdays", () => {
  it("lists the Advent hours on their own", async () => {
    const { formatWindows } = await import("./why");
    const ws = [
      { days: ["mo", "tu", "we", "th", "fr"], from: "09:00", to: "17:00" },
      { days: ["sa"], from: "09:00", to: "14:00" },
      { days: ["sa"], from: "09:00", to: "17:00", adventOnly: true },
    ] as never;
    expect(formatWindows(ws, "en")).toBe("Mon-Fri 09:00-17:00; Sat 09:00-14:00; Advent Saturdays 09:00-17:00");
    expect(formatWindows(ws, "de")).toContain("Advents-Sa 09:00-17:00");
  });
});
