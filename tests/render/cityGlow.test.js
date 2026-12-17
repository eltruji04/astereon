import { describe, expect, it } from "vitest";
import { cityGlowStrength } from "../../src/render/cityGlow.js";

describe("cityGlowStrength (step 48)", () => {
  it("is 0 under a natural sky, grows with the lights, and is full in a big city's centre", () => {
    expect(cityGlowStrength(22)).toBe(0);
    expect(cityGlowStrength(21)).toBeCloseTo(0.25, 6);
    expect(cityGlowStrength(18.3)).toBeGreaterThan(0.9);
    expect(cityGlowStrength(16)).toBe(1);
  });
});
