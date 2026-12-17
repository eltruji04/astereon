/**
 * The Milky Way (step 47): where it is on the sky and how bright, read from
 * the map that scripts/data/build_milkyway.py makes (public/data/milkyway.png).
 *
 * The map is equirectangular in J2000 coordinates: across, right ascension
 * from 0h at the left edge to 24h at the right one; down, declination from
 * +90° at the top to −90° at the bottom. Each pixel has two values, from 0
 * (no Milky Way) to 5 (its brightest clouds): `levels`, how many of the 5
 * outlines of d3-celestial contain it, and `glow`, the same blurred by
 * about 0.9° on the sky.
 *
 * Only numbers here: drawing is in src/render/milkyWay.js.
 */

import { DEG_TO_RAD, RAD_TO_DEG } from "./angles.js";
import { createSkyContext, starToHorizontal } from "./coordinates.js";

/** The brightest value of the map (the number of outlines). */
export const MILKY_WAY_LEVELS = 5;

/**
 * @typedef {object} MilkyWayMap
 * @property {number} width
 * @property {number} height
 * @property {Float32Array} levels 0 to 5, row by row from the top
 * @property {Float32Array} glow 0 to 5, blurred
 */

/**
 * Turns the decoded picture (RGBA bytes, as a canvas gives them) into the
 * two maps: red is the outlines, green the blurred glow, both times 51.
 *
 * @param {{width: number, height: number, data: Uint8ClampedArray | Uint8Array}} image
 * @returns {MilkyWayMap}
 */
export function milkyWayFromPixels({ width, height, data }) {
  const levels = new Float32Array(width * height);
  const glow = new Float32Array(width * height);
  const scale = MILKY_WAY_LEVELS / 255;
  for (let i = 0; i < width * height; i++) {
    levels[i] = data[i * 4] * scale;
    glow[i] = data[i * 4 + 1] * scale;
  }
  return { width, height, levels, glow };
}

/**
 * The map's value at a point of the sky, mixing the 4 nearest pixels
 * (bilinear), across 0h of right ascension too.
 *
 * @param {MilkyWayMap} map
 * @param {"levels" | "glow"} channel
 * @param {number} raDeg right ascension in degrees (any turn)
 * @param {number} decDeg
 */
export function sampleMilkyWay(map, channel, raDeg, decDeg) {
  const { width, height } = map;
  const values = map[channel];
  const fx = ((((raDeg % 360) + 360) % 360) / 360) * width - 0.5;
  const fy = Math.min(height - 1, Math.max(0, ((90 - decDeg) / 180) * height - 0.5));
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const xa = ((x0 % width) + width) % width;
  const xb = (xa + 1) % width;
  const yb = Math.min(height - 1, y0 + 1);
  const top = values[y0 * width + xa] * (1 - tx) + values[y0 * width + xb] * tx;
  const bottom = values[yb * width + xa] * (1 - tx) + values[yb * width + xb] * tx;
  return top * (1 - ty) + bottom * ty;
}

const horizontalVector = ({ altDeg, azDeg }) => {
  const alt = altDeg * DEG_TO_RAD;
  const az = azDeg * DEG_TO_RAD;
  return [Math.cos(alt) * Math.sin(az), Math.cos(alt) * Math.cos(az), Math.sin(alt)];
};

/**
 * Where the three J2000 axes point for the observer at a moment, as vectors
 * of the observer's frame (x east, y north, z up, like the projection):
 * towards right ascension 0h on the equator, towards 6h on the equator and
 * towards the north celestial pole.
 *
 * Going from J2000 to what the observer sees (precession, then the Earth's
 * rotation and the latitude) is a rotation, so these three vectors are all
 * it takes to turn any direction one way (a · x + b · y + c · z) or back
 * (three dot products). Without refraction: it lifts objects near the
 * horizon by up to half a degree, and the Milky Way is a wide, soft glow.
 *
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} observer
 * @returns {[number[], number[], number[]]}
 */
export function j2000Axes(date, observer) {
  const sky = createSkyContext(date, observer, { refraction: false });
  return [
    horizontalVector(starToHorizontal({ raHours: 0, decDeg: 0 }, sky)),
    horizontalVector(starToHorizontal({ raHours: 6, decDeg: 0 }, sky)),
    horizontalVector(starToHorizontal({ raHours: 0, decDeg: 90 }, sky)),
  ];
}

/**
 * J2000 right ascension and declination of a direction of the observer's
 * frame (x east, y north, z up).
 *
 * @param {number[]} vector unit vector
 * @param {ReturnType<typeof j2000Axes>} axes
 */
export function vectorToJ2000(vector, axes) {
  const [ax, ay, az] = axes;
  const x = ax[0] * vector[0] + ax[1] * vector[1] + ax[2] * vector[2];
  const y = ay[0] * vector[0] + ay[1] * vector[1] + ay[2] * vector[2];
  const z = az[0] * vector[0] + az[1] * vector[1] + az[2] * vector[2];
  return {
    raDeg: Math.atan2(y, x) * RAD_TO_DEG,
    decDeg: Math.asin(Math.max(-1, Math.min(1, z))) * RAD_TO_DEG,
  };
}

/** A small random number generator with a seed (mulberry32), so the dust is the same on every visit. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The "star dust" of style C: thousands of tiny, faint points scattered on
 * the Milky Way, more where it is brighter. They are not real stars (no
 * catalog lists them): they suggest the countless stars too faint to see
 * one by one, whose light makes the glow. Fixed on the sky, so they turn
 * with it.
 *
 * Points are spread evenly over the whole sphere and each one is kept with
 * a chance that grows with the map's value there: (value / 5)^1.3 · 0.9.
 *
 * @param {MilkyWayMap} map
 * @param {{tries?: number, seed?: number}} [options]
 * @returns {{vectors: Float32Array, brightness: Uint8Array}} J2000 unit
 *   vectors (x, y, z one after another) and, for each, 0 (faint), 1 or 2 (brighter)
 */
export function starDust(map, { tries = 160_000, seed = 47 } = {}) {
  const random = seededRandom(seed);
  const vectors = [];
  const brightness = [];
  for (let i = 0; i < tries; i++) {
    // Even over the sphere: z evenly from −1 to 1, the angle around evenly
    const z = random() * 2 - 1;
    const angle = random() * 2 * Math.PI;
    const keep = random();
    const look = random();
    const value = sampleMilkyWay(map, "levels", angle * RAD_TO_DEG, Math.asin(z) * RAD_TO_DEG) / MILKY_WAY_LEVELS;
    if (keep >= value ** 1.3 * 0.9) continue;
    const r = Math.sqrt(1 - z * z);
    vectors.push(r * Math.cos(angle), r * Math.sin(angle), z);
    brightness.push(look < 0.15 ? 2 : look < 0.55 ? 1 : 0);
  }
  return { vectors: Float32Array.from(vectors), brightness: Uint8Array.from(brightness) };
}
