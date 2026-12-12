/**
 * Sun, Moon and planets, computed with Astronomy Engine
 * (https://github.com/cosinekitty/astronomy, MIT license, v2.1.19).
 *
 * Unlike stars, these bodies move against the background, so their
 * positions come from ephemerides (models of their orbits) instead of a
 * fixed catalog. Astronomy Engine also handles what matters for them and
 * not for stars: light travel time, and parallax (the Moon is close enough
 * that its position shifts by up to ~1° depending on where on Earth you are).
 *
 * Functions used (checked against astronomy.d.ts of v2.1.19):
 * - Equator(body, date, observer, ofdate, aberration): topocentric RA/Dec
 * - Horizon(date, observer, ra, dec, refraction): altitude and azimuth
 * - Illumination(body, date): visual magnitude and phase
 */

import { Equator, Horizon, Illumination, Observer } from "astronomy-engine";

/**
 * Bodies drawn in the sky. Uranus (magnitude ~5.7) and Neptune (~7.8) are
 * fainter than the stars in the catalog (≤ 5) and need binoculars, but they
 * are drawn too (step 40, Santiago's choice): the whole Solar System.
 * Ids are the names Astronomy Engine uses for its Body values.
 */
export const BODY_IDS = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];

/** Planets that need binoculars or a telescope (step 40). */
export const FAINT_PLANET_IDS = ["Uranus", "Neptune"];

/**
 * @param {{latDeg: number, lonDeg: number, heightM?: number}} location
 * @returns {Observer} Astronomy Engine's observer (height above sea level in meters;
 *   the FING's 37 m is ellipsoidal, the difference does not matter here)
 */
export function toObserver(location) {
  return new Observer(location.latDeg, location.lonDeg, location.heightM ?? 0);
}

/**
 * Where a Solar System body appears for an observer at a moment.
 *
 * @param {string} bodyId one of BODY_IDS
 * @param {Date} date
 * @param {Observer} observer from toObserver()
 * @param {{refraction?: boolean}} [options] refraction on by default, like the stars
 * @returns {{id: string, altDeg: number, azDeg: number, raHours: number,
 *   decDeg: number, distAu: number, mag: number, phaseFraction: number}}
 */
export function bodyPosition(bodyId, date, observer, { refraction = true } = {}) {
  // ofdate = true: coordinates of date (precession and nutation applied),
  // as Horizon() expects. aberration = true: where the light really appears.
  const equatorial = Equator(bodyId, date, observer, true, true);
  const horizontal = Horizon(
    date,
    observer,
    equatorial.ra,
    equatorial.dec,
    refraction ? "normal" : undefined,
  );
  const illumination = Illumination(bodyId, date);

  return {
    id: bodyId,
    altDeg: horizontal.altitude,
    azDeg: horizontal.azimuth,
    raHours: equatorial.ra,
    decDeg: equatorial.dec,
    distAu: equatorial.dist,
    mag: illumination.mag,
    // Lit fraction of the disk: 0 = new Moon, 1 = full (also for planets)
    phaseFraction: illumination.phase_fraction,
  };
}

/** Positions of all BODY_IDS at once. */
export function solarSystemPositions(date, location, options) {
  const observer = toObserver(location);
  return BODY_IDS.map((bodyId) => bodyPosition(bodyId, date, observer, options));
}
