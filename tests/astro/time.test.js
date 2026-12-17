import { describe, expect, it } from "vitest";
import { degToHours, normalizeDeg } from "../../src/astro/angles.js";
import { JD_J2000, greenwichSiderealDeg, julianDate, localSiderealDeg } from "../../src/astro/time.js";
import { FING } from "../../src/astro/location.js";

/** Converts hours, minutes and seconds of time to degrees. */
function hmsToDeg(hours, minutes, seconds) {
  return (hours + minutes / 60 + seconds / 3600) * 15;
}

/** Smallest difference between two angles, handling the 0°/360° wrap. */
function angleDiffDeg(a, b) {
  const diff = Math.abs(normalizeDeg(a) - normalizeDeg(b));
  return Math.min(diff, 360 - diff);
}

describe("normalizeDeg", () => {
  it("wraps angles into [0, 360)", () => {
    expect(normalizeDeg(370)).toBeCloseTo(10, 10);
    expect(normalizeDeg(-10)).toBeCloseTo(350, 10);
    expect(normalizeDeg(360)).toBe(0);
    expect(normalizeDeg(0)).toBe(0);
  });
});

describe("julianDate", () => {
  it("gives 2451545.0 for J2000.0 (2000-01-01 12:00)", () => {
    expect(julianDate(new Date(Date.UTC(2000, 0, 1, 12)))).toBe(JD_J2000);
  });

  it("gives 2440587.5 for the Unix epoch", () => {
    expect(julianDate(new Date(0))).toBe(2_440_587.5);
  });

  it("matches Meeus example 7.a: 1957 October 4.81 -> JD 2436116.31", () => {
    // 0.81 day = 19 h 26 min 24 s
    const date = new Date(Date.UTC(1957, 9, 4, 19, 26, 24));
    expect(julianDate(date)).toBeCloseTo(2_436_116.31, 6);
  });
});

describe("greenwichSiderealDeg", () => {
  it("matches Meeus example 12.a: 1987-04-10 0h UT -> 13h 10m 46.3668s", () => {
    const date = new Date(Date.UTC(1987, 3, 10, 0, 0, 0));
    // 1e-5° is about 0.0024 s of time
    expect(greenwichSiderealDeg(date)).toBeCloseTo(hmsToDeg(13, 10, 46.3668), 5);
  });

  it("matches Meeus example 12.b: 1987-04-10 19:21:00 UT -> 8h 34m 57.0896s", () => {
    const date = new Date(Date.UTC(1987, 3, 10, 19, 21, 0));
    expect(greenwichSiderealDeg(date)).toBeCloseTo(hmsToDeg(8, 34, 57.0896), 5);
  });

  it("agrees with the IAU 2006 Earth-rotation-angle formula within 0.0001°", () => {
    // Independent formula: IERS Conventions (2010), eqs. 5.15 and 5.32.
    // GMST = ERA + polynomial (arcseconds). Using UTC for both UT1 and TT
    // changes the result by far less than the tolerance.
    function gmstIau2006Deg(date) {
      const du = julianDate(date) - JD_J2000;
      const t = du / 36_525;
      // 1.00273781191135448 in the IERS Conventions; a JavaScript number keeps 17 digits of it
      const eraDeg = 360 * (0.779_057_273_264 + 1.002_737_811_911_354_6 * du);
      const polyArcsec =
        0.014506 +
        4612.156534 * t +
        1.3915817 * t ** 2 -
        0.00000044 * t ** 3 -
        0.000029956 * t ** 4 -
        0.0000000368 * t ** 5;
      return normalizeDeg(eraDeg + polyArcsec / 3600);
    }

    const dates = [
      Date.UTC(1987, 3, 10, 19, 21),
      Date.UTC(2000, 0, 1, 12),
      Date.UTC(2026, 11, 10, 3, 0),
      Date.UTC(2030, 5, 21, 22, 15),
    ];
    for (const ms of dates) {
      const date = new Date(ms);
      expect(angleDiffDeg(greenwichSiderealDeg(date), gmstIau2006Deg(date))).toBeLessThan(0.0001);
    }
  });

  it("advances about 3 min 56 s of time per solar day (one extra turn per year)", () => {
    const day1 = greenwichSiderealDeg(new Date(Date.UTC(2026, 11, 10, 3)));
    const day2 = greenwichSiderealDeg(new Date(Date.UTC(2026, 11, 11, 3)));
    const gainedSeconds = (normalizeDeg(day2 - day1) / 15) * 3600;
    expect(gainedSeconds).toBeCloseTo(236.555, 2);
  });
});

describe("localSiderealDeg", () => {
  it("adds the longitude: Montevideo is 56.16687° west of Greenwich", () => {
    const date = new Date(Date.UTC(1987, 3, 10, 19, 21, 0));
    const expectedDeg = normalizeDeg(hmsToDeg(8, 34, 57.0896) + FING.lonDeg);
    expect(localSiderealDeg(date, FING.lonDeg)).toBeCloseTo(expectedDeg, 5);
  });

  it("stays in [0, 360) when the longitude pushes it below zero", () => {
    // GMST at 1987-04-10 19:21 UT is about 128.7°; 128.7 − 200 would be negative.
    const lstDeg = localSiderealDeg(new Date(Date.UTC(1987, 3, 10, 19, 21)), -200);
    expect(lstDeg).toBeGreaterThanOrEqual(0);
    expect(lstDeg).toBeLessThan(360);
  });
});

describe("degToHours", () => {
  it("converts 360° to 24 h and 15° to 1 h", () => {
    expect(degToHours(360)).toBe(24);
    expect(degToHours(15)).toBe(1);
  });
});
