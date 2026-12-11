/**
 * Default observing location: Faculty of Engineering (UdelaR), Parque Rodó,
 * Montevideo. Geodetic point A3FI, measured with GNSS.
 * Source: FING, "Monografías red MARGIA 2025", v3
 * https://www.fing.edu.uy/sites/default/files/2025-09/monografias-red-margia-2025_v3-ok_0.pdf
 */
export const FING = {
  latDeg: -34.91973, // south is negative
  lonDeg: -56.16687, // west is negative
  heightM: 37, // ellipsoidal height; it does not change sky positions
  timeZone: "America/Montevideo",
};

/**
 * GPS location (step 35). Farther than this from the FING the landscape of
 * the rambla does not belong on the horizon: a flat ground is drawn instead.
 * Montevideo spans about 20 km from the FING (Carrasco is 15 km away).
 */
export const MONTEVIDEO_RADIUS_KM = 20;

/**
 * Closer to the poles, the Sun can stay up (or down) for whole days, and
 * the app counts on a sunset and a sunrise every night: farther than this
 * latitude a GPS location is not used. Polar day and night only start at
 * 66.6°; 65° leaves a margin.
 */
export const MAX_ABS_LAT_DEG = 65;

/**
 * GPS locations are kept with 2 decimals (0.01°, about 1 km), chosen by
 * Santiago: enough for the sky (it moves the stars by 0.01°) without
 * keeping or sending the exact place.
 */
export function roundCoordDeg(deg) {
  return Math.round(deg * 100) / 100;
}

const EARTH_RADIUS_KM = 6371;

/**
 * Distance between two places along the Earth's surface (haversine
 * formula, on a sphere: at most 0.5 % off, plenty here).
 *
 * @param {{latDeg: number, lonDeg: number}} a
 * @param {{latDeg: number, lonDeg: number}} b
 * @returns {number} kilometers
 */
export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.latDeg - a.latDeg) * rad;
  const dLon = (b.lonDeg - a.lonDeg) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latDeg * rad) * Math.cos(b.latDeg * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}
