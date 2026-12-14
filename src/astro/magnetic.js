/**
 * Magnetic declination: how far a compass points away from true north.
 * Step 44 points the phone at the sky with its compass, which finds
 * magnetic north; the sky is computed from true north (geographic).
 *
 * In Montevideo the compass points 11.8° west of true north. Value of the
 * International Geomagnetic Reference Field (IGRF-14) at the FING on
 * 14 December 2026, from the British Geological Survey's web service:
 * https://geomag.bgs.ac.uk/web_service/GMModels/igrf/14/?latitude=-34.91973&longitude=-56.16687&altitude=0&date=2026-12-14&format=json
 * declination −11.816° (east positive), changing −7.3′ per year.
 *
 * Farther than 20 km from the FING the value is not known here (it changes
 * from place to place, by several degrees across a country): the app does
 * not correct it, and the "Ajustar" button fixes it by hand.
 */

import { FING, MONTEVIDEO_RADIUS_KM, distanceKm } from "./location.js";

/** Montevideo's declination (IGRF-14, British Geological Survey). */
export const MONTEVIDEO_DECLINATION = {
  degrees: -11.816, // east positive: the compass points 11.8° to the west
  at: Date.UTC(2026, 11, 14),
  degreesPerYear: -7.3 / 60,
};

const MS_PER_YEAR = 365.25 * 24 * 3600 * 1000;

/**
 * Magnetic declination at a place and moment, in degrees (east positive),
 * or null where it is not known (farther than 20 km from the FING).
 * True azimuth = magnetic azimuth + declination.
 *
 * @param {{latDeg: number, lonDeg: number}} location
 * @param {Date} date
 * @returns {number | null}
 */
export function magneticDeclinationDeg(location, date) {
  if (distanceKm(location, FING) > MONTEVIDEO_RADIUS_KM) return null;
  const { degrees, at, degreesPerYear } = MONTEVIDEO_DECLINATION;
  return degrees + ((date.getTime() - at) / MS_PER_YEAR) * degreesPerYear;
}
