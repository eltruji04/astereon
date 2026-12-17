/**
 * Step 43: the reference lines (celestial equator, ecliptic, meridian and
 * the altitude and azimuth grid).
 *
 * Checked against:
 * - Meeus, "Astronomical Algorithms", 2nd ed. (1998): examples 22.a
 *   (obliquity) and 13.a (ecliptic to equatorial);
 * - JPL Horizons: the Sun seen from the FING on the 1st of each month of
 *   2027 (tests/fixtures/horizons-ecliptic.json, from
 *   scripts/reference/fetch_horizons_ecliptic.py). The ecliptic must pass through
 *   it, and the month marks must be where it is.
 */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import { toVector } from "../../src/astro/sphere.js";
import { julianDate } from "../../src/astro/time.js";
import {
  altAzGrid,
  celestialEquator,
  celestialPoles,
  ecliptic,
  eclipticLatitudeDeg,
  eclipticPoint,
  eclipticToEquatorial,
  gridSteps,
  lineContext,
  meanObliquityDeg,
  meridian,
  sunMonthMarks,
} from "../../src/astro/referenceLines.js";

const horizons = JSON.parse(readFileSync(new URL("../fixtures/horizons-ecliptic.json", import.meta.url), "utf-8"));

/** Angle between two directions in the sky, in degrees. */
function separationDeg(a, b) {
  const [u, v] = [toVector(a), toVector(b)];
  const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  return (Math.acos(Math.min(1, Math.max(-1, dot))) * 180) / Math.PI;
}

/** Where a line of points crosses altitude 0 (linear between the two points around it). */
function horizonCrossings(points) {
  const crossings = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (a.altDeg === 0 || Math.sign(a.altDeg) === Math.sign(b.altDeg)) continue;
    const t = a.altDeg / (a.altDeg - b.altDeg);
    let deltaAz = b.azDeg - a.azDeg;
    if (deltaAz > 180) deltaAz -= 360;
    if (deltaAz < -180) deltaAz += 360;
    crossings.push((((a.azDeg + t * deltaAz) % 360) + 360) % 360);
  }
  return crossings.sort((x, y) => x - y);
}

describe("obliquity of the ecliptic", () => {
  it("matches Meeus example 22.a (1987 April 10, 0h TD): 23°26'27.407\"", () => {
    // The example gives the mean obliquity: 23°26'27.407" = 23.440946°
    expect(meanObliquityDeg(2_446_895.5)).toBeCloseTo(23 + 26 / 60 + 27.407 / 3600, 6);
  });

  it("is about 23.436° at the end of 2026 and slowly getting smaller", () => {
    const now = meanObliquityDeg(julianDate(new Date("2026-12-13T00:00:00Z")));
    expect(now).toBeCloseTo(23.4362, 3);
    expect(meanObliquityDeg(julianDate(new Date("2126-12-13T00:00:00Z")))).toBeLessThan(now);
  });
});

describe("ecliptic and equatorial coordinates", () => {
  it("match Meeus example 13.a (Pollux)", () => {
    // λ = 113.215630°, β = 6.684170°, ε = 23.4392911° → α = 116.328942°, δ = 28.026183°
    const { raDeg, decDeg } = eclipticToEquatorial(113.21563, 6.68417, 23.4392911);
    expect(raDeg).toBeCloseTo(116.328942, 5);
    expect(decDeg).toBeCloseTo(28.026183, 5);
    expect(eclipticLatitudeDeg(raDeg, decDeg, 23.4392911)).toBeCloseTo(6.68417, 5);
  });

  it("put the equinoxes on the equator and the solstices at ±obliquity", () => {
    const eps = 23.44;
    expect(eclipticToEquatorial(0, 0, eps)).toEqual({ raDeg: 0, decDeg: 0 });
    expect(eclipticToEquatorial(90, 0, eps).decDeg).toBeCloseTo(eps, 10);
    expect(eclipticToEquatorial(180, 0, eps).decDeg).toBeCloseTo(0, 10);
    expect(eclipticToEquatorial(270, 0, eps).decDeg).toBeCloseTo(-eps, 10);
    expect(eclipticToEquatorial(270, 0, eps).raDeg).toBeCloseTo(270, 10);
  });
});

describe("the Sun is on the ecliptic (JPL Horizons, FING, 2027)", () => {
  it("its ecliptic latitude, from Horizons' right ascension and declination, is almost 0", () => {
    for (const sun of horizons.sun) {
      const eps = meanObliquityDeg(julianDate(new Date(sun.utc)));
      // Horizons' position is "apparent" (with nutation): a few arcseconds of difference
      expect(Math.abs(eclipticLatitudeDeg(sun.raDeg, sun.decDeg, eps))).toBeLessThan(0.005);
    }
  });

  it("the app's ecliptic passes through the Sun as seen from the FING (less than 0.02°)", () => {
    for (const sun of horizons.sun) {
      const date = new Date(sun.utc);
      // Horizons gives the position without refraction ("airless")
      const context = lineContext(date, FING, false);
      const onLine = eclipticPoint(sun.eclLonDeg, context);
      expect(separationDeg(onLine, sun)).toBeLessThan(0.02);
      // And the line itself (here a point every 0.01°) runs within 0.02° of it
      const points = ecliptic(date, FING, { stepDeg: 0.01, refraction: false });
      const closest = Math.min(...points.map((point) => separationDeg(point, sun)));
      expect(closest).toBeLessThan(0.02);
    }
  });

  it("the month marks are where Horizons puts the Sun on the 1st of each month", () => {
    const marks = sunMonthMarks(2027);
    expect(marks.map((mark) => mark.month)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    marks.forEach((mark, i) => {
      let difference = Math.abs(mark.lonDeg - horizons.sun[i].eclLonDeg);
      if (difference > 180) difference = 360 - difference;
      expect(difference).toBeLessThan(0.01);
    });
  });
});

describe("celestial equator", () => {
  const date = new Date("2026-12-14T01:00:00Z");

  it("crosses the horizon exactly at east and west (without refraction)", () => {
    const points = celestialEquator(date, FING, { stepDeg: 0.5, refraction: false });
    const [east, west] = horizonCrossings(points);
    expect(east).toBeCloseTo(90, 1);
    expect(west).toBeCloseTo(270, 1);
  });

  it("is highest on the meridian, to the north, at 90° − 34.92° = 55.08°", () => {
    const points = celestialEquator(date, FING, { refraction: false, stepDeg: 0.1 });
    const top = points.reduce((best, point) => (point.altDeg > best.altDeg ? point : best));
    expect(top.altDeg).toBeCloseTo(90 + FING.latDeg, 2);
    expect(Math.min(top.azDeg, 360 - top.azDeg)).toBeLessThan(0.5);
  });

  it("closes on itself", () => {
    const points = celestialEquator(date, FING);
    expect(points).toHaveLength(361);
    expect(separationDeg(points[0], points[360])).toBeLessThan(1e-5);
  });
});

describe("ecliptic", () => {
  it("at the March equinox (longitude 0°) meets the equator", () => {
    const context = lineContext(new Date("2026-12-14T01:00:00Z"), FING, false);
    const equator = celestialEquator(new Date("2026-12-14T01:00:00Z"), FING, { refraction: false, stepDeg: 0.01 });
    const point = eclipticPoint(0, context);
    expect(Math.min(...equator.map((p) => separationDeg(p, point)))).toBeLessThan(0.01);
  });
});

describe("poles, meridian and grid", () => {
  it("the south celestial pole is over the south point, as high as the latitude", () => {
    const { south, north } = celestialPoles(FING);
    expect(south.altDeg).toBeCloseTo(-FING.latDeg, 10);
    expect(south.azDeg).toBeCloseTo(180, 10);
    expect(north.altDeg).toBeCloseTo(FING.latDeg, 10);
    expect(Math.min(north.azDeg, 360 - north.azDeg)).toBeCloseTo(0, 10);
  });

  it("the meridian goes from north through the zenith to south", () => {
    const points = meridian();
    expect(points.every((point) => point.azDeg === 0 || point.azDeg === 180)).toBe(true);
    expect(points.some((point) => point.altDeg === 90)).toBe(true);
    expect(horizonCrossings(points)).toEqual([0, 180]);
  });

  it("the grid has a circle every step (without the horizon) and a line every step", () => {
    const grid = altAzGrid({ altStepDeg: 15, azStepDeg: 15 });
    expect(grid.circles.map((circle) => circle.altDeg)).toEqual([-75, -60, -45, -30, -15, 15, 30, 45, 60, 75]);
    expect(grid.lines).toHaveLength(24);
    // Lines stop one step below the zenith, except the four cardinal ones
    const top = (line) => line.points[line.points.length - 1].altDeg;
    expect(top(grid.lines.find((line) => line.azDeg === 90))).toBe(90);
    expect(top(grid.lines.find((line) => line.azDeg === 15))).toBe(75);
  });

  it("the grid gets finer when zooming in", () => {
    expect(gridSteps(100).altStepDeg).toBe(15);
    expect(gridSteps(60).altStepDeg).toBe(10);
    expect(gridSteps(20).altStepDeg).toBe(5);
  });
});
