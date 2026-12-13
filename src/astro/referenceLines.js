/**
 * Step 43: the reference lines astronomers draw on the sky, as lists of
 * points in altitude and azimuth. Only numbers: drawing them is in
 * src/render/referenceLines.js.
 *
 * - Celestial equator: the Earth's equator projected on the sky. Every
 *   point of it has declination 0°.
 * - Ecliptic: the Sun's yearly path among the stars; the Moon and the
 *   planets stay close to it. It is the equator tilted by the obliquity
 *   (about 23.44°), the tilt of the Earth's axis.
 * - Meridian: the line from the south point of the horizon to the north
 *   point, through the zenith (straight up). Every object reaches its
 *   highest point when it crosses it.
 * - Altitude and azimuth grid: circles of equal altitude (parallel to the
 *   horizon) and lines of equal azimuth (from the horizon to the zenith).
 *
 * The equator and the ecliptic are "of date", like the star positions
 * after precession (see precession.js): the same grid the stars are
 * carried to, so the lines stay right under them.
 */

import { SunPosition } from "astronomy-engine";
import { DEG_TO_RAD, RAD_TO_DEG, normalizeDeg } from "./angles.js";
import { equatorialToHorizontal, refractionDeg } from "./coordinates.js";
import { DAYS_PER_CENTURY, JD_J2000, julianDate, localSiderealDeg } from "./time.js";

const ARCSEC_TO_DEG = 1 / 3600;

/**
 * Mean obliquity of the ecliptic: the angle between the equator and the
 * ecliptic, which slowly changes (about 47" less per century now).
 *
 * Formula: Meeus, "Astronomical Algorithms", 2nd ed. (1998), eq. 22.2
 * (IAU 1976, the same system as the precession angles the app uses).
 *
 * @param {number} jd Julian Date
 * @returns {number} degrees (23.4362° at the end of 2026)
 */
export function meanObliquityDeg(jd) {
  const t = (jd - JD_J2000) / DAYS_PER_CENTURY;
  const arcsec = 84381.448 - 46.815 * t - 0.00059 * t ** 2 + 0.001813 * t ** 3;
  return arcsec * ARCSEC_TO_DEG;
}

/**
 * From ecliptic coordinates (longitude along the ecliptic, latitude away
 * from it) to equatorial ones, both of date. Meeus eqs. 13.3 and 13.4.
 *
 * @param {number} lonDeg ecliptic longitude
 * @param {number} latDeg ecliptic latitude (0 on the ecliptic)
 * @param {number} obliquityDeg from meanObliquityDeg()
 * @returns {{raDeg: number, decDeg: number}}
 */
export function eclipticToEquatorial(lonDeg, latDeg, obliquityDeg) {
  const lon = lonDeg * DEG_TO_RAD;
  const lat = latDeg * DEG_TO_RAD;
  const eps = obliquityDeg * DEG_TO_RAD;
  const ra = Math.atan2(Math.sin(lon) * Math.cos(eps) - Math.tan(lat) * Math.sin(eps), Math.cos(lon));
  const dec = Math.asin(Math.sin(lat) * Math.cos(eps) + Math.cos(lat) * Math.sin(eps) * Math.sin(lon));
  return { raDeg: normalizeDeg(ra * RAD_TO_DEG), decDeg: dec * RAD_TO_DEG };
}

/**
 * The other way: ecliptic latitude of an equatorial position (Meeus eq. 13.2).
 * Used by the tests: the Sun's must be (almost) 0.
 *
 * @returns {number} degrees away from the ecliptic, north positive
 */
export function eclipticLatitudeDeg(raDeg, decDeg, obliquityDeg) {
  const ra = raDeg * DEG_TO_RAD;
  const dec = decDeg * DEG_TO_RAD;
  const eps = obliquityDeg * DEG_TO_RAD;
  return (
    Math.asin(Math.sin(dec) * Math.cos(eps) - Math.cos(dec) * Math.sin(eps) * Math.sin(ra)) * RAD_TO_DEG
  );
}

/**
 * What the lines need about the moment and the place, computed once.
 *
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} observer
 * @param {boolean} [refraction] like the stars, on by default
 */
export function lineContext(date, observer, refraction = true) {
  return {
    lstDeg: localSiderealDeg(date, observer.lonDeg),
    latDeg: observer.latDeg,
    obliquityDeg: meanObliquityDeg(julianDate(date)),
    refraction,
  };
}

/** A point of equatorial coordinates of date, as seen: with refraction, like the stars. */
export function seen(raDeg, decDeg, context) {
  const { altDeg, azDeg } = equatorialToHorizontal(raDeg, decDeg, context.lstDeg, context.latDeg);
  return { altDeg: context.refraction ? altDeg + refractionDeg(altDeg) : altDeg, azDeg };
}

/**
 * The celestial equator, one point every `stepDeg` of right ascension
 * (the first point repeated at the end, so it closes).
 *
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} observer
 * @param {{stepDeg?: number, refraction?: boolean}} [options]
 * @returns {Array<{altDeg: number, azDeg: number, raDeg: number}>}
 */
export function celestialEquator(date, observer, { stepDeg = 1, refraction = true } = {}) {
  const context = lineContext(date, observer, refraction);
  const points = [];
  for (let raDeg = 0; raDeg <= 360; raDeg += stepDeg) {
    points.push({ ...seen(raDeg, 0, context), raDeg });
  }
  return points;
}

/**
 * The ecliptic, one point every `stepDeg` of ecliptic longitude.
 * Longitude 0° is where the Sun is at the March equinox; 90°, the June
 * solstice; 180°, September; 270°, December.
 *
 * @returns {Array<{altDeg: number, azDeg: number, lonDeg: number}>}
 */
export function ecliptic(date, observer, { stepDeg = 1, refraction = true } = {}) {
  const context = lineContext(date, observer, refraction);
  const points = [];
  for (let lonDeg = 0; lonDeg <= 360; lonDeg += stepDeg) {
    points.push({ ...eclipticPoint(lonDeg, context), lonDeg });
  }
  return points;
}

/**
 * A point of the ecliptic (latitude 0) as seen at that moment and place.
 *
 * @param {number} lonDeg ecliptic longitude
 * @param {ReturnType<typeof lineContext>} context
 * @returns {{altDeg: number, azDeg: number}}
 */
export function eclipticPoint(lonDeg, context) {
  const { raDeg, decDeg } = eclipticToEquatorial(lonDeg, 0, context.obliquityDeg);
  return seen(raDeg, decDeg, context);
}

/**
 * Where the Sun is on the ecliptic on the 1st of each month (at 12:00 UT),
 * for the marks "☉ ene", "☉ feb"... It moves about 1° a day, so the year
 * hardly matters: the same day of another year is less than 0.3° away.
 * Ecliptic longitude of date from Astronomy Engine (SunPosition).
 *
 * @param {number} year
 * @returns {Array<{month: number, lonDeg: number}>} month 0 = January
 */
export function sunMonthMarks(year) {
  return Array.from({ length: 12 }, (_, month) => ({
    month,
    lonDeg: SunPosition(new Date(Date.UTC(year, month, 1, 12))).elon,
  }));
}

/**
 * Where the celestial poles are: for the south one, straight above the
 * south point at an altitude equal to the latitude (34.9° in Montevideo).
 * Without refraction: a direction, not something seen through the air.
 *
 * @returns {{south: {altDeg: number, azDeg: number}, north: {altDeg: number, azDeg: number}}}
 */
export function celestialPoles(observer) {
  const south = equatorialToHorizontal(0, -90, 0, observer.latDeg);
  const north = equatorialToHorizontal(0, 90, 0, observer.latDeg);
  return { south, north };
}

/**
 * The meridian: from the north point of the horizon, up through the
 * zenith, down to the south point, and on below the horizon to close the
 * circle. Fixed for an observer: it does not depend on the time.
 *
 * @returns {Array<{altDeg: number, azDeg: number}>}
 */
export function meridian({ stepDeg = 1 } = {}) {
  const points = [];
  // North half: altitude −90° (straight down) to 90° (zenith) at azimuth 0°...
  for (let altDeg = -90; altDeg <= 90; altDeg += stepDeg) points.push({ altDeg, azDeg: 0 });
  // ...and the south half back down, from the zenith to straight down
  for (let altDeg = 90 - stepDeg; altDeg >= -90; altDeg -= stepDeg) points.push({ altDeg, azDeg: 180 });
  return points;
}

/**
 * The altitude and azimuth grid: a circle every `altStepDeg` of altitude
 * (the horizon itself is left out: it is already drawn) and a line every
 * `azStepDeg` of azimuth. Azimuth lines stop below the zenith, where they
 * would all bunch together, except the four cardinal ones.
 *
 * @param {{altStepDeg: number, azStepDeg: number, pointStepDeg?: number}} steps
 * @returns {{circles: Array<{altDeg: number, points: Array}>, lines: Array<{azDeg: number, points: Array}>}}
 */
export function altAzGrid({ altStepDeg, azStepDeg, pointStepDeg = 1 }) {
  const circles = [];
  for (let altDeg = -90 + altStepDeg; altDeg < 90; altDeg += altStepDeg) {
    if (Math.abs(altDeg) < 1e-9) continue;
    const points = [];
    for (let azDeg = 0; azDeg <= 360; azDeg += pointStepDeg) points.push({ altDeg, azDeg });
    circles.push({ altDeg, points });
  }
  const lines = [];
  for (let azDeg = 0; azDeg < 360; azDeg += azStepDeg) {
    const top = azDeg % 90 === 0 ? 90 : 90 - altStepDeg;
    const points = [];
    for (let altDeg = -90 + altStepDeg; altDeg <= top; altDeg += pointStepDeg) points.push({ altDeg, azDeg });
    lines.push({ azDeg, points });
  }
  return { circles, lines };
}

/**
 * How far apart the grid's lines are for a field of view: every 15° in the
 * wide view, 10° when zoomed in, 5° closer still.
 *
 * @param {number} fovDeg horizontal field of view
 * @returns {{altStepDeg: number, azStepDeg: number}}
 */
export function gridSteps(fovDeg) {
  const stepDeg = fovDeg > 90 ? 15 : fovDeg > 40 ? 10 : 5;
  return { altStepDeg: stepDeg, azStepDeg: stepDeg };
}
