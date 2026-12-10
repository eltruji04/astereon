/**
 * Time scales for astronomy: Julian Date and sidereal time.
 *
 * Everything here takes plain numbers or Date objects and returns numbers.
 * Nothing here draws or touches the page.
 */

import { normalizeDeg } from "./angles.js";

/** Milliseconds in one day. */
const MS_PER_DAY = 86_400_000;

/** Julian Date of the Unix epoch, 1970-01-01 00:00 UTC. */
const JD_UNIX_EPOCH = 2_440_587.5;

/** Julian Date of the J2000.0 reference epoch, 2000-01-01 12:00. */
export const JD_J2000 = 2_451_545.0;

/** Days in one Julian century. */
export const DAYS_PER_CENTURY = 36_525;

/**
 * Julian Date: days (with fraction) counted continuously since
 * 4713 BC January 1 at noon. It has no months, years or time zones,
 * which makes time differences a simple subtraction.
 *
 * A JavaScript Date counts milliseconds since 1970-01-01 00:00 UTC,
 * so the conversion is a division and a shift.
 *
 * @param {Date} date
 * @returns {number} Julian Date (UTC-based)
 */
export function julianDate(date) {
  return date.getTime() / MS_PER_DAY + JD_UNIX_EPOCH;
}

/**
 * Greenwich Mean Sidereal Time: the right ascension that is crossing
 * the meridian of Greenwich at this moment, as an angle.
 *
 * Formula: Meeus, "Astronomical Algorithms", 2nd ed. (1998), eq. 12.4
 * (IAU 1982 expression):
 *
 *   θ0 = 280.46061837° + 360.98564736629° · D + 0.000387933° · T² − T³ / 38710000
 *
 * where D = JD − 2451545.0 (days since J2000.0) and T = D / 36525
 * (Julian centuries since J2000.0).
 *
 * The formula expects UT1. JavaScript gives UTC, which differs from UT1 by
 * less than 0.9 s, so the error is below 0.004°, well inside the 0.1° goal.
 *
 * @param {Date} date
 * @returns {number} GMST in degrees, in [0, 360)
 */
export function greenwichSiderealDeg(date) {
  return greenwichSiderealDegFromJd(julianDate(date));
}

/**
 * Same as greenwichSiderealDeg, but takes a Julian Date directly.
 * Useful when the date is already a JD (tests, book examples).
 *
 * @param {number} jd Julian Date (UT)
 * @returns {number} GMST in degrees, in [0, 360)
 */
export function greenwichSiderealDegFromJd(jd) {
  const daysSinceJ2000 = jd - JD_J2000;
  const centuries = daysSinceJ2000 / DAYS_PER_CENTURY;

  const thetaDeg =
    280.46061837 +
    360.98564736629 * daysSinceJ2000 +
    0.000387933 * centuries ** 2 -
    centuries ** 3 / 38_710_000;

  return normalizeDeg(thetaDeg);
}

/**
 * Local Mean Sidereal Time: the right ascension crossing the observer's
 * meridian. Each degree of longitude east adds one degree.
 *
 * @param {Date} date
 * @param {number} lonDeg observer longitude, east positive (Montevideo is negative)
 * @returns {number} LMST in degrees, in [0, 360)
 */
export function localSiderealDeg(date, lonDeg) {
  return normalizeDeg(greenwichSiderealDeg(date) + lonDeg);
}
