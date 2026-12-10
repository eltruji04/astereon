import { describe, expect, it } from "vitest";
import { starColor, starRadius } from "../../src/render/starStyle.js";

const parseRgb = (css) => css.match(/\d+/g).map(Number);

describe("starRadius", () => {
  it.each(["continuous", "steps"])("makes brighter stars bigger (%s)", (mode) => {
    for (let mag = -1.5; mag < 5; mag += 0.25) {
      expect(starRadius(mag, mode)).toBeGreaterThanOrEqual(starRadius(mag + 0.25, mode));
    }
  });

  it("never draws a star smaller than half a pixel", () => {
    expect(starRadius(5)).toBeGreaterThanOrEqual(0.5);
    expect(starRadius(7)).toBeGreaterThanOrEqual(0.5);
  });
});

describe("starColor", () => {
  it("is white when there is no color index or no saturation", () => {
    expect(starColor(null)).toBe("rgb(255, 255, 255)");
    expect(starColor(1.5, 0)).toBe("rgb(255, 255, 255)");
  });

  it("is bluish for hot stars and reddish for cool stars", () => {
    const [hotR, , hotB] = parseRgb(starColor(-0.25)); // like Rigel or Achernar
    const [coolR, , coolB] = parseRgb(starColor(1.5)); // like Betelgeuse
    expect(hotB).toBeGreaterThan(hotR);
    expect(coolR).toBeGreaterThan(coolB);
  });

  it("gets closer to white with lower saturation", () => {
    const [, , fullB] = parseRgb(starColor(1.5, 1));
    const [, , softB] = parseRgb(starColor(1.5, 0.4));
    expect(softB).toBeGreaterThan(fullB);
    expect(softB).toBeLessThanOrEqual(255);
  });

  it("clamps values outside the table", () => {
    expect(starColor(-1)).toBe(starColor(-0.3));
    expect(starColor(3)).toBe(starColor(1.5));
  });
});
