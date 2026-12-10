/**
 * Precession: carries star positions from the catalog epoch (J2000.0)
 * to the date being shown.
 *
 * The Earth's axis slowly traces a circle, like a spinning top, once every
 * ~26,000 years. The equatorial grid (right ascension and declination) is
 * tied to that axis, so it slides under the stars: about 50" per year,
 * roughly 0.37° between 2000 and 2026.
 *
 * Method: Meeus, "Astronomical Algorithms", 2nd ed. (1998), chapter 21,
 * rigorous method with the IAU 1976 angles (eqs. 21.3 and 21.4), starting
 * from J2000.0.
 *
 * Not included (each one is far below the 0.1° goal for naked-eye stars):
 * - proper motion of the stars themselves (largest bright-star case,
 *   Alpha Centauri, about 0.03° in 26 years);
 * - nutation (≤ 0.005°) and aberration (≤ 0.006°).
 */

import { DEG_TO_RAD, RAD_TO_DEG, normalizeDeg } from "./angles.js";
import { DAYS_PER_CENTURY, JD_J2000 } from "./time.js";

const ARCSEC_TO_DEG = 1 / 3600;

/**
 * The three rotation angles that take the J2000.0 grid to the grid of date.
 *
 * @param {number} jd Julian Date of the target date
 * @returns {{zetaDeg: number, zDeg: number, thetaDeg: number}}
 */
export function precessionAngles(jd) {
  // Julian centuries from J2000.0 to the target date
  const t = (jd - JD_J2000) / DAYS_PER_CENTURY;

  const zetaArcsec = 2306.2181 * t + 0.30188 * t ** 2 + 0.017998 * t ** 3;
  const zArcsec = 2306.2181 * t + 1.09468 * t ** 2 + 0.018203 * t ** 3;
  const thetaArcsec = 2004.3109 * t - 0.42665 * t ** 2 - 0.041833 * t ** 3;

  return {
    zetaDeg: zetaArcsec * ARCSEC_TO_DEG,
    zDeg: zArcsec * ARCSEC_TO_DEG,
    thetaDeg: thetaArcsec * ARCSEC_TO_DEG,
  };
}

/**
 * Applies precession to one J2000.0 position (Meeus eq. 21.4).
 * Compute the angles once with precessionAngles() and reuse them for every star.
 *
 * @param {number} raDeg right ascension at J2000.0, in degrees
 * @param {number} decDeg declination at J2000.0, in degrees
 * @param {{zetaDeg: number, zDeg: number, thetaDeg: number}} angles
 * @returns {{raDeg: number, decDeg: number}} position for the target date
 */
export function precess(raDeg, decDeg, angles) {
  const dec0 = decDeg * DEG_TO_RAD;
  const raPlusZeta = (raDeg + angles.zetaDeg) * DEG_TO_RAD;
  const theta = angles.thetaDeg * DEG_TO_RAD;

  const a = Math.cos(dec0) * Math.sin(raPlusZeta);
  const b =
    Math.cos(theta) * Math.cos(dec0) * Math.cos(raPlusZeta) - Math.sin(theta) * Math.sin(dec0);
  const c =
    Math.sin(theta) * Math.cos(dec0) * Math.cos(raPlusZeta) + Math.cos(theta) * Math.sin(dec0);

  return {
    raDeg: normalizeDeg(Math.atan2(a, b) * RAD_TO_DEG + angles.zDeg),
    // Meeus suggests another formula very close to the pole, for hand
    // calculations with few digits; with JavaScript's double precision
    // asin stays accurate even for Polaris.
    decDeg: Math.asin(c) * RAD_TO_DEG,
  };
}
