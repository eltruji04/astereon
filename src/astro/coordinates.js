/**
 * From the catalog's equatorial coordinates (right ascension, declination)
 * to what an observer sees: altitude above the horizon and azimuth.
 *
 * Conventions used across the app (see the glossary in the project doc):
 * - altitude: 0° on the horizon, 90° straight up (zenith), negative below;
 * - azimuth: measured from north towards east: 0° N, 90° E, 180° S, 270° W.
 */

import { DEG_TO_RAD, RAD_TO_DEG, hoursToDeg, normalizeDeg } from "./angles.js";
import { precess, precessionAngles } from "./precession.js";
import { julianDate, localSiderealDeg } from "./time.js";

/**
 * Converts equatorial coordinates of date to horizontal coordinates.
 *
 * Formulas: Meeus, "Astronomical Algorithms", 2nd ed. (1998), eqs. 13.5
 * and 13.6. Meeus measures azimuth from the south; here 180° is added so
 * that it is measured from the north.
 *
 * @param {number} raDeg right ascension (of date), in degrees
 * @param {number} decDeg declination (of date), in degrees
 * @param {number} lstDeg local sidereal time, in degrees
 * @param {number} latDeg observer latitude, south negative
 * @returns {{altDeg: number, azDeg: number}} geometric (true) position
 */
export function equatorialToHorizontal(raDeg, decDeg, lstDeg, latDeg) {
  // Hour angle: how far the object has moved west of the meridian.
  const hourAngle = (lstDeg - raDeg) * DEG_TO_RAD;
  const dec = decDeg * DEG_TO_RAD;
  const lat = latDeg * DEG_TO_RAD;

  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);

  // Meeus 13.5 multiplied through by cos(dec), so it also works at dec = ±90°.
  const azFromSouth = Math.atan2(
    Math.cos(dec) * Math.sin(hourAngle),
    Math.cos(dec) * Math.cos(hourAngle) * Math.sin(lat) - Math.sin(dec) * Math.cos(lat),
  );

  return {
    altDeg: Math.asin(sinAlt) * RAD_TO_DEG,
    azDeg: normalizeDeg(azFromSouth * RAD_TO_DEG + 180),
  };
}

/**
 * Atmospheric refraction: the air bends light, so objects look higher than
 * they really are. About 0.5° on the horizon, about 1' at 45°, 0 overhead.
 *
 * Formula: Sæmundsson (1986), as given in Meeus eq. 16.4. It goes from the
 * true altitude to the apparent one, for 10 °C and 1010 hPa.
 *
 * Below −1° the formula stops being meaningful (and blows up near −5°),
 * so the value at −1° is used there. Objects that low are hidden by the
 * landscape anyway; this keeps a rising star moving smoothly.
 *
 * @param {number} trueAltDeg geometric altitude, in degrees
 * @returns {number} how much to add to the altitude, in degrees
 */
export function refractionDeg(trueAltDeg) {
  const h = Math.max(trueAltDeg, -1);
  const refractionArcmin = 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * DEG_TO_RAD);
  // The formula gives a tiny negative value right at the zenith; clamp it.
  return Math.max(refractionArcmin, 0) / 60;
}

/**
 * Everything together: where a catalog star appears in the sky for an
 * observer at a given moment.
 *
 * For many stars at the same moment, use createSkyContext() once and
 * starToHorizontal() for each star, so the shared values are computed once.
 *
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} observer
 * @param {{refraction?: boolean}} [options] refraction is on by default
 */
export function createSkyContext(date, observer, { refraction = true } = {}) {
  return {
    angles: precessionAngles(julianDate(date)),
    lstDeg: localSiderealDeg(date, observer.lonDeg),
    latDeg: observer.latDeg,
    refraction,
  };
}

/**
 * @param {{raHours: number, decDeg: number}} star J2000.0 position from stars.json
 * @param {ReturnType<typeof createSkyContext>} sky
 * @returns {{altDeg: number, azDeg: number}} apparent position
 */
export function starToHorizontal(star, sky) {
  const ofDate = precess(hoursToDeg(star.raHours), star.decDeg, sky.angles);
  const { altDeg, azDeg } = equatorialToHorizontal(ofDate.raDeg, ofDate.decDeg, sky.lstDeg, sky.latDeg);
  return {
    altDeg: sky.refraction ? altDeg + refractionDeg(altDeg) : altDeg,
    azDeg,
  };
}
