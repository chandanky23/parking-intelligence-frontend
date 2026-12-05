import { describe, expect, it } from "vitest";
import { bearing, currentStreet, nextTurn, roadBearing, onRoad } from "./nav";
import { parseOsrm, type LngLat } from "./route";

const line: LngLat[] = [[13.4, 52.5], [13.41, 52.5], [13.41, 52.51]];
const step = (type: string, modifier: string, location: LngLat, name = "", lanes?: unknown) => ({ name, maneuver: { type, modifier, location }, intersections: [{ lanes }] });
const route = parseOsrm({ code: "Ok", routes: [{ distance: 1800, duration: 300, geometry: { coordinates: line }, legs: [{ steps: [
  step("depart", "straight", line[0], "Westweg"),
  step("turn", "left", line[1], "Nordweg", [{ indications: ["left"], valid: true }, { indications: ["straight"], valid: false }]),
  step("arrive", "", line[2]),
] }] }] })!;

describe("driving view", () => {
  it("points north and east", () => {
    expect(bearing([13.4, 52.5], [13.4, 52.51])).toBeCloseTo(0, 0);
    expect(bearing([13.4, 52.5], [13.41, 52.5])).toBeCloseTo(90, 0);
  });
  it("follows the road, and gives up away from it", () => {
    expect(roadBearing(line, 52.505, 13.41)).toBeCloseTo(0, 0);
    expect(roadBearing(line, 52.52, 13.42)).toBeNull();
  });
  it("shows the next turn with lanes, distance and what comes after", () => {
    const t = nextTurn(route, 52.5, 13.405)!;
    expect(t).toMatchObject({ type: "turn", modifier: "left", name: "Nordweg" });
    expect(t.lanes).toEqual([{ dir: "left", valid: true }, { dir: "straight", valid: false }]);
    expect(t.then?.type).toBe("arrive");
    expect(t.inM).toBeGreaterThan(300);
    expect(t.inM).toBeLessThan(380);
    expect(nextTurn(route, 52.505, 13.41)?.type).toBe("arrive");
  });
  it("names the current street", () => {
    expect(currentStreet(route, 52.5, 13.405)).toBe("Westweg");
    expect(currentStreet(route, 52.505, 13.41)).toBe("Nordweg");
  });
});

describe("onRoad", () => {
  const road: [number, number][] = [[13.4, 52.5], [13.4, 52.502]]; // due north
  const beside = 13.4 - 20 / (111_320 * Math.cos(52.501 * (Math.PI / 180))); // 20 m west
  it("draws the car on the route when close and going its way", () => {
    expect(onRoad(road, 52.501, beside, 10).lng).toBeCloseTo(13.4, 6);
    expect(onRoad(road, 52.501, beside, null).lng).toBeCloseTo(13.4, 6);
  });
  it("keeps the raw position when driving across or against it, or far away", () => {
    expect(onRoad(road, 52.501, beside, 90).lng).toBe(beside);
    expect(onRoad(road, 52.501, beside, 180).lng).toBe(beside);
    expect(onRoad(road, 52.501, 13.401, 0).lng).toBe(13.401);
  });
});
