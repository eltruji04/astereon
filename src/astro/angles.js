/**
 * Small helpers for angles. JavaScript's Math.sin, Math.cos, etc. work in
 * radians, while astronomy data comes in degrees and hours.
 */

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

/**
 * Wraps any angle into the range [0, 360).
 * Example: 370 -> 10, -10 -> 350.
 */
export function normalizeDeg(angleDeg) {
  const wrapped = angleDeg % 360;
  return wrapped < 0 ? wrapped + 360 : wrapped;
}

/**
 * Which of the 8 compass directions an azimuth is closest to:
 * 0 = north, 1 = northeast, 2 = east, ... 7 = northwest.
 * Each direction covers 45°, centered on it: north is 337.5° to 22.5°.
 */
export function compassIndex(azDeg) {
  return Math.round(normalizeDeg(azDeg) / 45) % 8;
}

/** Converts an angle in degrees to hours (360° = 24 h). */
export function degToHours(angleDeg) {
  return angleDeg / 15;
}

/** Converts hours to degrees (1 h = 15°). */
export function hoursToDeg(hours) {
  return hours * 15;
}
