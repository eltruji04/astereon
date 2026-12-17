/**
 * The satellite icon at the top of its card: the same silhouette as on the sky.
 */
import { describe, expect, it } from "vitest";
import { SKY_STYLE } from "../../../src/render/theme.js";
import { satelliteIconSvg } from "../../../src/ui/card/satelliteIcon.js";

describe("satelliteIconSvg", () => {
  it("draws each satellite's own shape", () => {
    const icons = ["iss", "tiangong", "hubble"].map((id) => satelliteIconSvg(id, true, SKY_STYLE.satellites));
    for (const svg of icons) expect(svg).toMatch(/^<svg viewBox="0 0 56 40"/);
    expect(new Set(icons).size).toBe(3);
    // The ISS has 10 solar panels (8 large wings and Zvezda's 2) and 3 modules
    expect(icons[0].match(/<rect/g)).toHaveLength(13);
  });

  it("stays inside the box", () => {
    for (const id of ["iss", "tiangong", "hubble"]) {
      const svg = satelliteIconSvg(id, true, SKY_STYLE.satellites);
      for (const [, x, y] of svg.matchAll(/<rect x="([-\d.]+)" y="([-\d.]+)"/g)) {
        expect(Number(x)).toBeGreaterThanOrEqual(2.9);
        expect(Number(y)).toBeGreaterThanOrEqual(2.9);
      }
    }
  });

  it("is only outlines in the Earth's shadow", () => {
    const svg = satelliteIconSvg("iss", false, SKY_STYLE.satellites);
    expect(svg).not.toContain('fill="rgb');
    expect(svg).not.toContain(SKY_STYLE.satellites.cellColor);
  });
});
