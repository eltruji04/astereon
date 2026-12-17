import { describe, expect, it } from "vitest";
import { j2000Axes, milkyWayFromPixels, sampleMilkyWay, starDust, vectorToJ2000 } from "../../src/astro/milkyWay.js";
import { createSkyContext, starToHorizontal } from "../../src/astro/coordinates.js";
import { FING } from "../../src/astro/location.js";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const toVector = ({ altDeg, azDeg }) => {
  const alt = (altDeg * Math.PI) / 180;
  const az = (azDeg * Math.PI) / 180;
  return [Math.cos(alt) * Math.sin(az), Math.cos(alt) * Math.cos(az), Math.sin(alt)];
};

/** A tiny map: 8 × 4 pixels, with given red and green values (0 to 255). */
function tinyMap(red, green = red) {
  const data = new Uint8Array(8 * 4 * 4);
  for (let i = 0; i < 32; i++)
    data.set([red(i % 8, Math.floor(i / 8)), green(i % 8, Math.floor(i / 8)), 0, 255], i * 4);
  return milkyWayFromPixels({ width: 8, height: 4, data });
}

describe("milkyWayFromPixels", () => {
  it("reads the outlines from red and the glow from green, from 0 to 5", () => {
    const map = tinyMap(
      () => 255,
      () => 51,
    );
    expect(map.levels[0]).toBeCloseTo(5, 6);
    expect(map.glow[0]).toBeCloseTo(1, 6);
  });
});

describe("sampleMilkyWay", () => {
  // Each pixel is 45° of right ascension and 45° of declination
  const map = tinyMap((x) => (x === 0 ? 255 : 0));

  it("gives a pixel's value at its middle", () => {
    expect(sampleMilkyWay(map, "levels", 22.5, 67.5)).toBeCloseTo(5, 6);
    expect(sampleMilkyWay(map, "levels", 112.5, 67.5)).toBe(0);
  });

  it("mixes neighbors halfway between them, also across 0h", () => {
    expect(sampleMilkyWay(map, "levels", 45, 67.5)).toBeCloseTo(2.5, 6);
    expect(sampleMilkyWay(map, "levels", 0, 67.5)).toBeCloseTo(2.5, 6);
    expect(sampleMilkyWay(map, "levels", 360, 67.5)).toBeCloseTo(2.5, 6);
    expect(sampleMilkyWay(map, "levels", -337.5, 67.5)).toBeCloseTo(5, 6);
  });

  it("stays inside the map at the poles", () => {
    expect(sampleMilkyWay(map, "levels", 22.5, 90)).toBeCloseTo(5, 6);
    expect(sampleMilkyWay(map, "levels", 22.5, -90)).toBeCloseTo(5, 6);
  });
});

describe("j2000Axes", () => {
  const date = new Date("2026-12-17T05:00:00Z");
  const axes = j2000Axes(date, FING);

  it("is a rotation: three perpendicular unit vectors, right-handed", () => {
    for (const a of axes) expect(dot(a, a)).toBeCloseTo(1, 12);
    expect(dot(axes[0], axes[1])).toBeCloseTo(0, 12);
    expect(dot(axes[0], axes[2])).toBeCloseTo(0, 12);
    const cross = [
      axes[0][1] * axes[1][2] - axes[0][2] * axes[1][1],
      axes[0][2] * axes[1][0] - axes[0][0] * axes[1][2],
      axes[0][0] * axes[1][1] - axes[0][1] * axes[1][0],
    ];
    for (let i = 0; i < 3; i++) expect(cross[i]).toBeCloseTo(axes[2][i], 12);
  });

  it("puts a star where the app draws it (without refraction), and back", () => {
    const sky = createSkyContext(date, FING, { refraction: false });
    for (const star of [
      { raHours: 6.75248, decDeg: -16.71612 }, // Sirius
      { raHours: 12.44331, decDeg: -63.09909 }, // Acrux
      { raHours: 2.5302, decDeg: 89.2641 }, // Polaris, near the pole
    ]) {
      const expected = toVector(starToHorizontal(star, sky));
      const ra = (star.raHours * 15 * Math.PI) / 180;
      const dec = (star.decDeg * Math.PI) / 180;
      const j = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
      const h = [0, 1, 2].map((i) => j[0] * axes[0][i] + j[1] * axes[1][i] + j[2] * axes[2][i]);
      for (let i = 0; i < 3; i++) expect(h[i]).toBeCloseTo(expected[i], 9);
      const back = vectorToJ2000(h, axes);
      expect((back.raDeg + 360) % 360).toBeCloseTo(star.raHours * 15, 6);
      expect(back.decDeg).toBeCloseTo(star.decDeg, 6);
    }
  });
});

describe("starDust", () => {
  // The northern half of the sky (top two rows) at level 5, the southern half empty
  const map = tinyMap((x, y) => (y < 2 ? 255 : 0));

  it("only scatters points where there is Milky Way", () => {
    const { vectors } = starDust(map, { tries: 4000 });
    for (let n = 2; n < vectors.length; n += 3) expect(vectors[n]).toBeGreaterThan(-0.4);
  });

  it("keeps about (value / 5)^1.3 · 0.9 of the points, evenly over the sphere", () => {
    const { brightness } = starDust(map, { tries: 20_000 });
    // Half the sphere at full value: about 45 % of the tries
    expect(brightness.length / 20_000).toBeGreaterThan(0.4);
    expect(brightness.length / 20_000).toBeLessThan(0.5);
  });

  it("is the same every time (a fixed seed), with three brightnesses", () => {
    const a = starDust(map, { tries: 3000 });
    const b = starDust(map, { tries: 3000 });
    expect(Array.from(a.vectors)).toEqual(Array.from(b.vectors));
    expect(new Set(a.brightness)).toEqual(new Set([0, 1, 2]));
  });
});
