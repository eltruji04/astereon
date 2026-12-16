import { describe, expect, it } from "vitest";
import { milkyWayVisibility } from "../../src/render/milkyWay.js";
import { starLimitMag } from "../../src/render/skyColor.js";

describe("milkyWayVisibility (step 47)", () => {
  it("is complete with the sky's color off, and with the Sun 18° or more below the horizon", () => {
    expect(milkyWayVisibility(Infinity, null)).toBe(1);
    expect(milkyWayVisibility(starLimitMag(-18), null)).toBe(1);
    expect(milkyWayVisibility(starLimitMag(-30), null)).toBe(1);
  });

  it("is hidden by day and until the Sun is about 15° below the horizon", () => {
    expect(milkyWayVisibility(starLimitMag(10), null)).toBe(0);
    expect(milkyWayVisibility(starLimitMag(-12), null)).toBe(0);
    expect(milkyWayVisibility(starLimitMag(-15), null)).toBe(0);
    const between = milkyWayVisibility(starLimitMag(-16.5), null);
    expect(between).toBeGreaterThan(0);
    expect(between).toBeLessThan(1);
  });

  it("is dimmed by the Moon when it is up, more the fuller it is", () => {
    const full = { altDeg: 40, phaseFraction: 1 };
    expect(milkyWayVisibility(Infinity, full)).toBeCloseTo(0.2, 6);
    expect(milkyWayVisibility(Infinity, { altDeg: 40, phaseFraction: 0.5 })).toBeCloseTo(0.6, 6);
    expect(milkyWayVisibility(Infinity, { altDeg: 40, phaseFraction: 0 })).toBe(1);
  });

  it("is not dimmed by a Moon below the horizon, and only partly by one just rising", () => {
    expect(milkyWayVisibility(Infinity, { altDeg: -5, phaseFraction: 1 })).toBe(1);
    expect(milkyWayVisibility(Infinity, { altDeg: 3, phaseFraction: 1 })).toBeCloseTo(0.6, 6);
  });
});
