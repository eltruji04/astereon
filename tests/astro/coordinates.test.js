import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hoursToDeg } from "../../src/astro/angles.js";
import {
  createSkyContext,
  equatorialToHorizontal,
  refractionDeg,
  starToHorizontal,
} from "../../src/astro/coordinates.js";
import { FING } from "../../src/astro/location.js";
import { precess, precessionAngles } from "../../src/astro/precession.js";
import { julianDate } from "../../src/astro/time.js";

const hmsToDeg = (h, m, s) => (h + m / 60 + s / 3600) * 15;
const dmsToDeg = (d, m, s) => Math.sign(d || 1) * (Math.abs(d) + m / 60 + s / 3600);

const { stars } = JSON.parse(
  readFileSync(new URL("../../public/data/stars.json", import.meta.url), "utf-8"),
);
const findStar = (id) => stars.find((star) => star.id === id);

/** Midnight in Montevideo on 2026-12-10 is 03:00 UTC. */
const MIDNIGHT_MVD = new Date(Date.UTC(2026, 11, 10, 3, 0));

/** One date every 10 minutes over a full day, starting at `start`. */
function dayOfDates(start) {
  return Array.from({ length: 144 }, (_, i) => new Date(start.getTime() + i * 10 * 60_000));
}

describe("equatorialToHorizontal", () => {
  it("matches Meeus example 13.b (Venus from Washington, 1987-04-10 19:21 UT)", () => {
    const latDeg = dmsToDeg(38, 55, 17);
    const lonDeg = -dmsToDeg(77, 3, 56); // west is negative
    // Meeus uses the apparent sidereal time of that moment: 8h 34m 56.853s
    const lstDeg = hmsToDeg(8, 34, 56.853) + lonDeg;
    const raDeg = hmsToDeg(23, 9, 16.641);
    const decDeg = -dmsToDeg(6, 43, 11.61);

    const { altDeg, azDeg } = equatorialToHorizontal(raDeg, decDeg, lstDeg, latDeg);

    // Book: h = 15.1249°, A = 68.0337° measured from the south -> 248.0337° from the north
    expect(altDeg).toBeCloseTo(15.1249, 3);
    expect(azDeg).toBeCloseTo(68.0337 + 180, 3);
  });

  it("puts a star on the meridian due north when it passes north of the zenith", () => {
    // From Montevideo (lat −34.9°), a star at dec −16.7° culminates to the north,
    // at altitude 90 − |lat − dec| = 90 − 18.2.
    const { altDeg, azDeg } = equatorialToHorizontal(100, -16.716, 100, FING.latDeg);
    expect(altDeg).toBeCloseTo(90 - Math.abs(FING.latDeg - -16.716), 6);
    expect(azDeg).toBeCloseTo(0, 6);
  });

  it("puts a star on the meridian due south when it passes south of the zenith", () => {
    const { altDeg, azDeg } = equatorialToHorizontal(100, -63.1, 100, FING.latDeg);
    expect(altDeg).toBeCloseTo(90 - Math.abs(FING.latDeg - -63.1), 6);
    expect(azDeg).toBeCloseTo(180, 6);
  });

  it("puts rising stars in the east and setting stars in the west", () => {
    // Hour angle −3 h (rising) and +3 h (setting) for a star on the equator
    const rising = equatorialToHorizontal(45, 0, 0, FING.latDeg);
    const setting = equatorialToHorizontal(0, 0, 45, FING.latDeg);
    expect(rising.azDeg).toBeGreaterThan(0);
    expect(rising.azDeg).toBeLessThan(180);
    expect(setting.azDeg).toBeGreaterThan(180);
    expect(setting.azDeg).toBeLessThan(360);
  });
});

describe("refractionDeg", () => {
  it("is about half a degree at the horizon", () => {
    // Sæmundsson gives about 29' for a true altitude of 0°
    expect(refractionDeg(0)).toBeCloseTo(28.98 / 60, 2);
  });

  it("is about 1 arcminute at 45° and zero at the zenith", () => {
    expect(refractionDeg(45)).toBeCloseTo(1 / 60, 3);
    expect(refractionDeg(90)).toBe(0);
  });

  it("shrinks steadily as the altitude grows", () => {
    for (let altDeg = -2; altDeg < 90; altDeg += 1) {
      expect(refractionDeg(altDeg)).toBeGreaterThanOrEqual(refractionDeg(altDeg + 1));
    }
  });
});

describe("the sky from Montevideo (sanity checks)", () => {
  it("has Sirius above the eastern horizon at midnight on 2026-12-10", () => {
    const sky = createSkyContext(MIDNIGHT_MVD, FING);
    const { altDeg, azDeg } = starToHorizontal(findStar("sirius"), sky);
    expect(altDeg).toBeGreaterThan(0);
    expect(azDeg).toBeGreaterThan(0);
    expect(azDeg).toBeLessThan(180);
  });

  it("never shows Polaris: it stays below the horizon all day", () => {
    const polaris = findStar("polaris");
    for (const date of dayOfDates(MIDNIGHT_MVD)) {
      expect(starToHorizontal(polaris, createSkyContext(date, FING)).altDeg).toBeLessThan(0);
    }
  });

  it("never sets Acrux (Southern Cross): lowest point = |dec| − (90 − |lat|)", () => {
    const acrux = findStar("acrux");
    const geometric = dayOfDates(MIDNIGHT_MVD).map(
      (date) => starToHorizontal(acrux, createSkyContext(date, FING, { refraction: false })).altDeg,
    );

    // Expected lowest altitude, using Acrux's declination for this date
    const ofDate = precess(
      hoursToDeg(acrux.raHours),
      acrux.decDeg,
      precessionAngles(julianDate(MIDNIGHT_MVD)),
    );
    const expectedMinDeg = Math.abs(ofDate.decDeg) - (90 - Math.abs(FING.latDeg));

    expect(Math.min(...geometric)).toBeGreaterThan(0);
    // Sampling every 10 minutes can miss the exact minimum by a hair
    expect(Math.min(...geometric)).toBeCloseTo(expectedMinDeg, 2);
  });
});
