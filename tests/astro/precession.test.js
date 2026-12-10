import { describe, expect, it } from "vitest";
import { precess, precessionAngles } from "../../src/astro/precession.js";
import { JD_J2000 } from "../../src/astro/time.js";

/** Hours, minutes, seconds of time -> degrees. */
const hmsToDeg = (h, m, s) => (h + m / 60 + s / 3600) * 15;
/** Degrees, arcminutes, arcseconds -> degrees (sign taken from the degrees). */
const dmsToDeg = (d, m, s) => Math.sign(d || 1) * (Math.abs(d) + m / 60 + s / 3600);

describe("precession", () => {
  it("leaves positions unchanged at J2000.0", () => {
    const result = precess(101.287, -16.716, precessionAngles(JD_J2000));
    expect(result.raDeg).toBeCloseTo(101.287, 10);
    expect(result.decDeg).toBeCloseTo(-16.716, 10);
  });

  it("matches Meeus example 21.b (θ Persei, J2000.0 -> 2028 Nov 13.19)", () => {
    const jd = 2_462_088.69;
    const years = (jd - JD_J2000) / 365.25;

    // The book example also applies the star's proper motion first:
    // +0.03425 s of time per year in RA and −0.0895" per year in Dec.
    const raDeg = hmsToDeg(2, 44, 11.986) + (0.03425 * years * 15) / 3600;
    const decDeg = dmsToDeg(49, 13, 42.48) + (-0.0895 * years) / 3600;

    const result = precess(raDeg, decDeg, precessionAngles(jd));

    // Book result: α = 2h 46m 11.331s, δ = +49° 20' 54.54"
    // Tolerance 0.00005° ≈ 0.01 s of time ≈ 0.2"
    expect(result.raDeg).toBeCloseTo(hmsToDeg(2, 46, 11.331), 4);
    expect(result.decDeg).toBeCloseTo(dmsToDeg(49, 20, 54.54), 4);
  });

  it("shifts stars by roughly 50\" per year (about 0.37° from 2000 to 2026)", () => {
    // A star on the celestial equator at RA 0h moves almost only in RA,
    // by about 3.07 s of time (46") per year.
    const jd2026 = JD_J2000 + 26.94 * 365.25;
    const result = precess(0, 0, precessionAngles(jd2026));
    const shiftDeg = Math.hypot(result.raDeg, result.decDeg);
    expect(shiftDeg).toBeGreaterThan(0.3);
    expect(shiftDeg).toBeLessThan(0.45);
  });
});
