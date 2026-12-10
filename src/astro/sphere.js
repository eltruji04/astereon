/**
 * Geometry on the sky sphere, using unit vectors in the observer's frame
 * (x towards east, y towards north, z straight up).
 */

import { DEG_TO_RAD, RAD_TO_DEG, normalizeDeg } from "./angles.js";

/** Alt/az (degrees) -> unit vector. */
export function toVector({ altDeg, azDeg }) {
  const alt = altDeg * DEG_TO_RAD;
  const az = azDeg * DEG_TO_RAD;
  return [Math.cos(alt) * Math.sin(az), Math.cos(alt) * Math.cos(az), Math.sin(alt)];
}

/** Unit vector -> alt/az (degrees). */
export function fromVector([x, y, z]) {
  return {
    altDeg: Math.asin(Math.max(-1, Math.min(1, z))) * RAD_TO_DEG,
    azDeg: normalizeDeg(Math.atan2(x, y) * RAD_TO_DEG),
  };
}

/**
 * The point `stepDeg` degrees away from `from`, moving along the great
 * circle (the shortest path on the sphere) towards `to`.
 *
 * Used to find which way the Sun is, as seen from the Moon's position on
 * the screen: a straight line between them on the screen would point the
 * wrong way when they are far apart, but the start of the great circle
 * always points the right way.
 *
 * @param {{altDeg: number, azDeg: number}} from
 * @param {{altDeg: number, azDeg: number}} to
 * @param {number} stepDeg
 */
export function stepTowards(from, to, stepDeg) {
  const a = toVector(from);
  const b = toVector(to);
  const cosAngle = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // Part of `to` perpendicular to `from`: the direction to move in
  const t = b.map((value, i) => value - cosAngle * a[i]);
  const length = Math.hypot(...t);
  if (length < 1e-12) return { ...from }; // same or opposite point: no defined direction

  const step = stepDeg * DEG_TO_RAD;
  return fromVector(a.map((value, i) => Math.cos(step) * value + (Math.sin(step) * t[i]) / length));
}
