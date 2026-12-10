import { describe, expect, it } from "vitest";
import { compassIndex } from "../../src/astro/angles.js";

describe("compassIndex", () => {
  it.each([
    [0, 0], // north
    [22.4, 0],
    [22.6, 1], // northeast starts at 22.5°
    [90, 2], // east
    [135, 3], // southeast
    [180, 4], // south
    [270, 6], // west
    [337.4, 7], // northwest
    [337.6, 0], // back to north
    [-45, 7], // negative angles wrap around
    [405, 1],
  ])("%f° -> %i", (azDeg, index) => {
    expect(compassIndex(azDeg)).toBe(index);
  });
});
