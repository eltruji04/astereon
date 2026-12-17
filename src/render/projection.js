/**
 * Stereographic projection: how the sky (a sphere around the observer) is
 * drawn on the flat screen.
 *
 * It projects every point from the spot directly behind the viewer onto a
 * plane in front. It keeps angles and shapes everywhere (constellations look
 * the same in the center and at the edges) and turns circles into circles.
 * Sizes grow towards the edges. Stellarium uses it by default.
 * Chosen over the gnomonic and cylindrical projections: it keeps small
 * shapes true (constellations look right) and handles wide fields better.
 *
 * Reference: Snyder, "Map Projections: A Working Manual", USGS Professional
 * Paper 1395 (1987), stereographic projection (oblique aspect).
 */

import { DEG_TO_RAD, RAD_TO_DEG } from "../astro/angles.js";

/**
 * Unit vector for a direction in the sky, in the observer's frame:
 * x towards east, y towards north, z straight up.
 */
function directionVector(altDeg, azDeg) {
  const alt = altDeg * DEG_TO_RAD;
  const az = azDeg * DEG_TO_RAD;
  return [Math.cos(alt) * Math.sin(az), Math.cos(alt) * Math.cos(az), Math.sin(alt)];
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * A view looking at (altDeg, azDeg). Precomputes the three axes of the
 * "camera": forward, right and up, so each star only needs three dot products.
 *
 * Pointing the phone at the sky, the phone can also be tilted to
 * one side. `rollDeg` turns the screen around the direction we look: with
 * a positive roll the screen's right edge goes up (counterclockwise), so
 * the horizon looks tilted the other way, like through a tilted window.
 *
 * @param {{altDeg: number, azDeg: number, rollDeg?: number}} center
 */
export function createView(center) {
  const az = center.azDeg * DEG_TO_RAD;
  const forward = directionVector(center.altDeg, center.azDeg);
  // Without roll, right is always horizontal, 90° clockwise from where we
  // look (looking east, right is south). This also works looking straight up.
  const level = [Math.cos(az), -Math.sin(az), 0];
  // Up = right × forward
  const levelUp = [
    level[1] * forward[2],
    -level[0] * forward[2],
    level[0] * forward[1] - level[1] * forward[0],
  ];
  const roll = (center.rollDeg ?? 0) * DEG_TO_RAD;
  if (roll === 0) return { center, forward, right: level, up: levelUp };
  const cos = Math.cos(roll);
  const sin = Math.sin(roll);
  const right = level.map((value, i) => value * cos + levelUp[i] * sin);
  const up = levelUp.map((value, i) => value * cos - level[i] * sin);
  return { center, forward, right, up };
}

/**
 * Projects a direction to plane coordinates around the view center:
 * x grows to the right, y grows upwards, (0, 0) is the center.
 *
 * With X, Y, Z the position relative to the view (right, up, forward),
 * the stereographic projection is (X, Y) · 2 / (1 + Z).
 *
 * @returns {{x: number, y: number} | null} null for the point straight behind
 */
export function project(altDeg, azDeg, view) {
  const v = directionVector(altDeg, azDeg);
  const x = dot(v, view.right);
  const y = dot(v, view.up);
  const z = dot(v, view.forward);
  if (z < -0.999) return null;
  const k = 2 / (1 + z);
  return { x: k * x, y: k * y };
}

/** Plane distance from the center for a point `angleDeg` away from it. */
export function radiusForAngle(angleDeg) {
  return 2 * Math.tan((angleDeg * DEG_TO_RAD) / 2);
}

/** Inverse of radiusForAngle: which angle is at a given plane distance. */
export function angleForRadius(radius) {
  return 2 * Math.atan(radius / 2) * RAD_TO_DEG;
}

/**
 * Pixels per unit of the projection plane, so that `fovDeg` fits across
 * the screen width.
 */
export function screenScale(width, fovDeg) {
  return width / 2 / radiusForAngle(fovDeg / 2);
}

/**
 * The view altitude that leaves the horizon at a given height of the
 * screen (like the mockup, with the landscape below). Straight below the
 * center, the horizon is exactly `altDeg` degrees away.
 *
 * @param {{width: number, height: number}} size screen size in CSS pixels
 * @param {number} fovDeg horizontal field of view
 * @param {number} horizonAt 0 = top of the screen, 1 = bottom
 */
export function altitudeForHorizonAt({ width, height }, fovDeg, horizonAt) {
  const horizonDistance = Math.max(0, (horizonAt - 0.5) * height) / screenScale(width, fovDeg);
  return Math.min(angleForRadius(horizonDistance), 90);
}

/**
 * Fits a view to the screen: looking at (altDeg, azDeg) with a given
 * horizontal field of view, and the screen turned by `rollDeg` (when
 * pointing the phone; 0 otherwise).
 *
 * @param {{width: number, height: number}} size screen size in CSS pixels
 * @param {{azDeg: number, altDeg: number, fovDeg: number, rollDeg?: number}} viewState
 */
export function fitView({ width, height }, { azDeg, altDeg, fovDeg, rollDeg = 0 }) {
  const scale = screenScale(width, fovDeg);
  const view = createView({ azDeg, altDeg, rollDeg });

  return {
    view,
    scale,
    /** Screen position in CSS pixels, or null if it cannot be drawn. */
    toScreen(altDeg, azDeg) {
      const p = project(altDeg, azDeg, view);
      return p && { x: width / 2 + p.x * scale, y: height / 2 - p.y * scale };
    },
  };
}
