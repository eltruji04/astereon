/**
 * Step 44 (option C): pointing the phone at the sky. Pure functions that
 * turn what the phone's sensors say into a view of the sky, so they can be
 * tested without a phone.
 *
 * The browser describes how the phone is turned with three angles
 * (W3C "DeviceOrientation Event Specification", section 4.1, and its
 * worked example): alpha around the vertical, beta around the screen's
 * side-to-side axis and gamma around its top-to-bottom axis, applied in
 * that order (Z, then X', then Y''). Together they are a rotation R that
 * takes a direction fixed to the phone to the same direction around us,
 * with x towards east, y towards north and z straight up: the same axes
 * as src/render/projection.js.
 *
 * On the phone: x towards the right edge of the screen, y towards its top
 * edge, z out of the screen towards the user's eyes. So the back camera
 * looks along −z.
 *
 *   R = Rz(alpha) · Rx(beta) · Ry(gamma)
 *
 * Example: held upright, the camera towards the north. The phone was turned
 * 90° around its side-to-side axis (beta = 90°): its top (y) now points up
 * (z) and the screen (z) faces south (−y), so the camera (−z) looks north.
 */

import { DEG_TO_RAD, RAD_TO_DEG, normalizeDeg } from "../../astro/angles.js";

/** Rotations by an angle in radians around each axis (right hand). */
const rotateZ = ([x, y, z], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
const rotateX = ([x, y, z], a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const rotateY = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (v) => {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/**
 * Where the back camera looks and where the screen's right edge points,
 * as directions around us (x east, y north, z up).
 *
 * The screen can be turned (the page rotates when the phone is held
 * sideways): `screenAngleDeg` is screen.orientation.angle, 90 when the phone
 * was turned a quarter counterclockwise. The screen's right is then the
 * phone's bottom edge.
 *
 * @param {{alphaDeg: number, betaDeg: number, gammaDeg: number}} angles from the sensors
 * @param {number} [screenAngleDeg]
 * @returns {{forward: number[], right: number[]}} unit vectors
 */
export function deviceVectors({ alphaDeg, betaDeg, gammaDeg }, screenAngleDeg = 0) {
  const a = alphaDeg * DEG_TO_RAD;
  const b = betaDeg * DEG_TO_RAD;
  const g = gammaDeg * DEG_TO_RAD;
  const toWorld = (v) => rotateZ(rotateX(rotateY(v, g), b), a);
  const s = screenAngleDeg * DEG_TO_RAD;
  return {
    forward: toWorld([0, 0, -1]),
    right: toWorld([Math.cos(s), -Math.sin(s), 0]),
  };
}

/**
 * The view those two directions make: where we look (azimuth and altitude)
 * and how much the screen is tilted to one side (roll, see createView in
 * src/render/projection.js).
 *
 * @param {{forward: number[], right: number[]}} vectors
 * @returns {{azDeg: number, altDeg: number, rollDeg: number}}
 */
export function vectorsToView({ forward, right }) {
  const altDeg = Math.asin(clamp(forward[2], -1, 1)) * RAD_TO_DEG;
  const azDeg = normalizeDeg(Math.atan2(forward[0], forward[1]) * RAD_TO_DEG);
  // The screen's right edge with no roll: level, 90° clockwise from where we look
  const az = azDeg * DEG_TO_RAD;
  const level = [Math.cos(az), -Math.sin(az), 0];
  const levelUp = [level[1] * forward[2], -level[0] * forward[2], level[0] * forward[1] - level[1] * forward[0]];
  const rollDeg = Math.atan2(dot(right, levelUp), dot(right, level)) * RAD_TO_DEG;
  return { azDeg, altDeg, rollDeg };
}

/**
 * Sensors are noisy: each new reading moves the directions only part of
 * the way, more the longer since the last one (a smoothing that forgets
 * the old readings in about `smoothMs`). Done on the directions, not the
 * angles, so it never jumps going through north (359° → 1°).
 *
 * @param {{forward: number[], right: number[]} | null} previous null the first time
 * @param {{forward: number[], right: number[]}} next
 * @param {number} elapsedMs since the previous reading
 * @param {number} [smoothMs]
 */
export function smoothVectors(previous, next, elapsedMs, smoothMs = SMOOTH_MS) {
  if (!previous) return next;
  const t = 1 - Math.exp(-Math.max(0, elapsedMs) / smoothMs);
  const mix = (a, b) => a.map((value, i) => value + (b[i] - value) * t);
  const forward = normalize(mix(previous.forward, next.forward));
  // Keep the right edge square to where we look
  const right = mix(previous.right, next.right);
  const along = dot(right, forward);
  return { forward, right: normalize(right.map((value, i) => value - along * forward[i])) };
}

/** How long the smoothing takes to forget a reading (milliseconds). */
export const SMOOTH_MS = 90;

/**
 * The sky's view while pointing: the sensors' view (from magnetic north)
 * turned to true north with the declination, plus the user's correction
 * from "Ajustar".
 *
 * @param {{azDeg: number, altDeg: number, rollDeg: number}} sensed from vectorsToView()
 * @param {object} correction
 * @param {number} correction.declinationDeg magnetic declination, east positive (0 if unknown)
 * @param {number} correction.azDeg from "Ajustar"
 * @param {number} correction.altDeg from "Ajustar"
 * @param {number} fovDeg field of view across the screen
 */
export function pointedView(sensed, { declinationDeg, azDeg, altDeg }, fovDeg) {
  return {
    azDeg: normalizeDeg(sensed.azDeg + declinationDeg + azDeg),
    altDeg: clamp(sensed.altDeg + altDeg, -90, 90),
    rollDeg: sensed.rollDeg,
    fovDeg,
  };
}

/**
 * "Ajustar": the finger drags the drawn sky until it sits on the real one,
 * like dragging the view (src/ui/sky/viewState.js), but on a screen that may be
 * tilted by `rollDeg`. Returns the new correction.
 *
 * @param {{azDeg: number, altDeg: number}} correction
 * @param {number} dx finger movement to the right, in CSS pixels
 * @param {number} dy finger movement down, in CSS pixels
 * @param {number} degPerPixel near the center of the screen
 * @param {number} rollDeg
 */
export function dragCorrection(correction, dx, dy, degPerPixel, rollDeg) {
  const roll = rollDeg * DEG_TO_RAD;
  // The movement along the level directions (right and down) of a screen without roll
  const alongRight = dx * Math.cos(roll) + dy * Math.sin(roll);
  const alongDown = dy * Math.cos(roll) - dx * Math.sin(roll);
  return {
    azDeg: ((correction.azDeg - alongRight * degPerPixel + 540) % 360) - 180,
    altDeg: clamp(correction.altDeg + alongDown * degPerPixel, -MAX_ALT_CORRECTION_DEG, MAX_ALT_CORRECTION_DEG),
  };
}

/** The sensors' tilt is much better than the compass: "Ajustar" moves the altitude only a little. */
export const MAX_ALT_CORRECTION_DEG = 10;

/**
 * A typical phone's main camera, about 26 mm in 35 mm-film terms: on its
 * long side (4:3 picture, 34.6 mm equivalent) it sees 2·atan(17.3/26) ≈ 67°.
 * An estimate: phones go from about 23 to 28 mm. No browser says what a
 * camera sees.
 */
export const CAMERA_LONG_SIDE_FOV_DEG = 67;

/**
 * The field of view to draw the sky with so it matches the camera's
 * picture shown on the screen. The picture fills the screen and is cut at
 * the sides (CSS object-fit: cover).
 *
 * The camera's picture is a flat projection (gnomonic): a point an angle θ
 * from the center lies at f·tan θ. The sky is stereographic: 2·tan(θ/2)
 * (src/render/projection.js). They agree in the middle of the screen when
 * the stereographic field of view is 4·atan(h/2), with h = tan(half the
 * camera's angle across the screen); at the edges of a field of 36° they
 * differ by less than 3 %.
 *
 * @param {{width: number, height: number}} video the picture, in its own pixels
 * @param {{width: number, height: number}} screen in CSS pixels
 * @param {number} [longSideFovDeg]
 * @returns {number} horizontal field of view for the sky, in degrees
 */
export function cameraFovDeg(video, screen, longSideFovDeg = CAMERA_LONG_SIDE_FOV_DEG) {
  // Focal length, in the picture's pixels
  const focal = Math.max(video.width, video.height) / 2 / Math.tan((longSideFovDeg / 2) * DEG_TO_RAD);
  // The picture is scaled to cover the screen: this much of its width shows
  const scale = Math.max(screen.width / video.width, screen.height / video.height);
  const halfTan = screen.width / scale / 2 / focal;
  return 4 * Math.atan(halfTan / 2) * RAD_TO_DEG;
}

/**
 * iPhones give alpha from wherever the phone pointed when the page started
 * listening, plus the compass heading (webkitCompassHeading, measured
 * clockwise from magnetic north). For a phone lying flat, the compass
 * heading of its top edge is 360° − alpha (alpha turns counterclockwise),
 * so alpha from north is −heading. The difference is how much to add to
 * the iPhone's alpha. Not tested on an iPhone: "Ajustar" fixes what is left.
 *
 * @param {number} alphaDeg the iPhone's alpha
 * @param {number} headingDeg webkitCompassHeading
 */
export function iosAlphaOffsetDeg(alphaDeg, headingDeg) {
  return normalizeDeg(-headingDeg - alphaDeg);
}

/**
 * The direction's name, in 16 parts (N, NNE, NE...): `names` comes from
 * the texts file.
 *
 * @param {number} azDeg
 * @param {string[]} names 16 names, from north clockwise
 */
export function directionName(azDeg, names) {
  return names[Math.round(normalizeDeg(azDeg) / 22.5) % 16];
}
