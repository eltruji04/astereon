/**
 * Jupiter's four big moons (Io, Europa, Ganymede and Callisto), the ones
 * Galileo saw in 1610: binoculars show them as dots in a line next to
 * Jupiter, and the line changes from one night to the next.
 *
 * Functions used (checked against astronomy.d.ts of v2.1.19):
 * - JupiterMoons(date): each moon's position from Jupiter's center, in au,
 *   in the J2000 equatorial frame (EQJ)
 * - GeoVector and HelioVector: Jupiter seen from the Earth and from the Sun
 *
 * Every position is where the moon was when the light we see left it (about
 * 40 minutes earlier: Io moves half a Jupiter radius in that time).
 *
 * Checked against JPL Horizons (tests/astro/jupiterMoons.test.js).
 */

import { C_AUDAY, GeoVector, HelioVector, JupiterMoons, KM_PER_AU } from "astronomy-engine";
import { RAD_TO_DEG } from "./angles.js";
import { RADIUS_KM, bodyOrientation, onDisk } from "./bodyOrientation.js";

/** In order of distance from Jupiter (the key Astronomy Engine uses for each one). */
export const MOON_IDS = ["io", "europa", "ganymede", "callisto"];

/**
 * Absolute magnitude V(1,0) of each moon (its brightness 1 au from the Sun
 * and from us), from JPL Horizons' satellite data (revised Mar 12, 2021).
 */
const ABSOLUTE_MAG = { io: -1.68, europa: -1.41, ganymede: -2.09, callisto: -1.05 };

/**
 * Diameter (twice the mean radius in JPL's "Planetary Satellite Physical
 * Parameters", https://ssd.jpl.nasa.gov/sats/phys_par/) and orbital period
 * (JPL Horizons' satellite data) of each moon.
 */
export const MOON_FACTS = {
  io: { diameterKm: 3643, periodDays: 1.77 },
  europa: { diameterKm: 3122, periodDays: 3.55 },
  ganymede: { diameterKm: 5262, periodDays: 7.155 },
  callisto: { diameterKm: 4821, periodDays: 16.691 },
};

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const fromAstro = (v) => [v.x, v.y, v.z];
const unit = (a) => a.map((v) => v / Math.hypot(...a));

/**
 * @typedef {object} JupiterMoon
 * @property {string} id one of MOON_IDS
 * @property {number} x across the line of sight, along Jupiter's equator
 *   (its `side`), in Jupiter equatorial radii
 * @property {number} y towards Jupiter's south (like the canvas, y grows downwards), same unit
 * @property {number} z towards us, same unit: positive = in front of Jupiter
 * @property {number} sepArcsec apparent distance from Jupiter's center
 * @property {number} eastArcsec how far east of Jupiter on the sky (J2000 axes)
 * @property {number} northArcsec how far north of Jupiter on the sky (J2000 axes)
 * @property {number} mag apparent magnitude
 * @property {boolean} behind hidden behind Jupiter's disk
 * @property {boolean} inFront crossing in front of Jupiter's disk
 * @property {boolean} inShadow in Jupiter's shadow: it goes dark
 */

/**
 * @param {Date} date
 * @param {import("./bodyOrientation.js").BodyOrientation} [orientation]
 *   Jupiter's, from bodyOrientation(): pass it if it is already computed
 * @returns {JupiterMoon[]}
 */
export function jupiterMoons(date, orientation = bodyOrientation("Jupiter", date)) {
  const geo = fromAstro(GeoVector("Jupiter", date, true));
  const distAu = Math.hypot(...geo);
  const emitted = new Date(date.getTime() - (distAu / C_AUDAY) * 86400000);
  const moons = JupiterMoons(emitted);
  const helio = fromAstro(HelioVector("Jupiter", emitted));
  const sunDistAu = Math.hypot(...helio);
  // From Jupiter, away from the Sun: the shadow points this way
  const antiSun = helio.map((v) => v / sunDistAu);

  const radiusAu = RADIUS_KM.Jupiter.equatorial / KM_PER_AU;
  const { flattening, outlineRatio } = orientation;
  const arcsecPerRadius = Math.atan(radiusAu / distAu) * RAD_TO_DEG * 3600;
  // The sky's north and east at Jupiter (J2000 axes)
  const u = orientation.towardsBody;
  const skyNorth = unit([-u[2] * u[0], -u[2] * u[1], 1 - u[2] * u[2]]);
  const skyEast = unit([-u[1], u[0], 0]);

  return MOON_IDS.map((id) => {
    const position = fromAstro(moons[id]);
    const { x, y, z } = onDisk(
      orientation,
      position.map((v) => v / radiusAu),
    );
    const overDisk = x * x + (y / outlineRatio) ** 2 < 1;

    // A cylinder as wide as Jupiter behind it (its full shadow is ~90 million
    // km long, far beyond Callisto); flattened like Jupiter
    const along = dot(position, antiSun);
    const across = position.map((v, i) => v - along * antiSun[i]);
    const acrossPolar = dot(across, orientation.north) / flattening;
    const acrossEquator = Math.sqrt(Math.max(0, dot(across, across) - dot(across, orientation.north) ** 2));
    const inShadow = along > 0 && Math.hypot(acrossEquator, acrossPolar) < radiusAu;

    const moonDistAu = Math.hypot(...position.map((v, i) => v + geo[i]));
    const moonSunAu = Math.hypot(...position.map((v, i) => v + helio[i]));
    return {
      id,
      x,
      y,
      z,
      sepArcsec: Math.hypot(x, y) * arcsecPerRadius,
      eastArcsec: (dot(position, skyEast) / radiusAu) * arcsecPerRadius,
      northArcsec: (dot(position, skyNorth) / radiusAu) * arcsecPerRadius,
      mag: ABSOLUTE_MAG[id] + 5 * Math.log10(moonDistAu * moonSunAu),
      behind: overDisk && z < 0,
      inFront: overDisk && z > 0,
      inShadow,
    };
  });
}
