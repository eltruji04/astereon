/**
 * Step 44: the compass points to magnetic north. In Montevideo, 11.8° west
 * of true north (IGRF-14 at the FING on 14/12/2026, British Geological
 * Survey; see src/astro/magnetic.js).
 */
import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import { magneticDeclinationDeg } from "../../src/astro/magnetic.js";

const POCITOS = { latDeg: -34.90951, lonDeg: -56.1425 };
const MADRID = { latDeg: 40.42, lonDeg: -3.7 };

describe("magneticDeclinationDeg", () => {
  it("is −11.816° at the FING on 14 December 2026", () => {
    expect(magneticDeclinationDeg(FING, new Date(Date.UTC(2026, 11, 14)))).toBeCloseTo(-11.816, 3);
  });

  it("moves 7.3′ west per year", () => {
    const later = new Date(Date.UTC(2027, 11, 14, 6));
    expect(magneticDeclinationDeg(FING, later)).toBeCloseTo(-11.816 - 7.3 / 60, 3);
  });

  it("is the same in all of Montevideo, and unknown far away", () => {
    const date = new Date(Date.UTC(2026, 11, 14));
    expect(magneticDeclinationDeg(POCITOS, date)).toBeCloseTo(-11.816, 3);
    expect(magneticDeclinationDeg(MADRID, date)).toBeNull();
  });
});
