/**
 * Artificial satellites (step 27): the International Space Station (ISS),
 * the Chinese space station Tiangong and the Hubble Space Telescope.
 *
 * Where a satellite is comes from its orbit, given as "mean elements" that
 * the US Space Force publishes every few hours and CelesTrak redistributes
 * (in the OMM format, the modern version of the "two-line elements" or TLE).
 * The SGP4 model turns those elements into a position at any moment; it is
 * the model the elements are made for, so no other model should be used
 * with them. satellite.js (MIT license) implements it.
 *
 * SGP4 gives the position in a frame centered on the Earth that does not
 * turn with it (TEME). Turning it with the Earth (Greenwich sidereal time)
 * and looking from the observer gives altitude and azimuth, like a star's.
 *
 * Accuracy: a set of elements is good to about 1 km on the day it is made,
 * and gets worse by a few km per day (more for the ISS when it fires its
 * engines). Seen from the ground at 500 km, 1 km is about 0.1°.
 */

import {
  ecfToLookAngles,
  eciToEcf,
  eciToGeodetic,
  gstime,
  jday,
  json2satrec,
  propagate,
  shadowFraction,
  sunPos,
} from "satellite.js";
import { DEG_TO_RAD, RAD_TO_DEG, normalizeDeg } from "./angles.js";
import { refractionDeg } from "./coordinates.js";
import { bodyPosition, toObserver } from "./solarSystem.js";

/** A pass counts as visible from this altitude up (the usual limit, also Heavens-Above's). */
export const VISIBLE_MIN_ALT_DEG = 10;

/** The sky is dark enough to see a satellite when the Sun is this far below the horizon (civil twilight). */
export const DARK_ENOUGH_SUN_ALT_DEG = -6;

/** Elements older than this are not used: the position would be off by too much. */
export const MAX_ELEMENTS_AGE_DAYS = 30;

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * Prepares a satellite for SGP4 from its OMM elements (as CelesTrak gives them in JSON).
 *
 * @param {object} omm one object of CelesTrak's FORMAT=JSON answer
 * @returns {{satrec: object, epoch: Date}}
 */
export function satelliteRecord(omm) {
  return { satrec: json2satrec(omm), epoch: new Date(`${omm.EPOCH}Z`) };
}

/** How old the elements are at `date`, in days (negative if they are from later). */
export function elementsAgeDays(record, date) {
  return (date - record.epoch) / MS_PER_DAY;
}

/**
 * Observer in the form satellite.js wants: radians and km.
 *
 * @param {{latDeg: number, lonDeg: number, heightM?: number}} location
 */
export function geodeticObserver(location) {
  return {
    latitude: location.latDeg * DEG_TO_RAD,
    longitude: location.lonDeg * DEG_TO_RAD,
    height: (location.heightM ?? 0) / 1000,
  };
}

/**
 * Where a satellite is at a moment, seen from the observer.
 *
 * @param {{satrec: object}} record from satelliteRecord()
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number, heightM?: number}} location
 * @param {{refraction?: boolean, shadow?: boolean}} [options] refraction is
 *   on by default, like for the stars; shadow says whether the satellite is
 *   lit by the Sun (it costs a little more)
 * @returns {null | {altDeg: number, azDeg: number, rangeKm: number, heightKm: number,
 *   speedKmS: number, latDeg: number, lonDeg: number, shadow?: number, eci: {x: number, y: number, z: number}}}
 *   null if SGP4 cannot give a position (for example, the satellite has fallen)
 */
export function satellitePosition(record, date, location, { refraction = true, shadow = false } = {}) {
  const state = propagate(record.satrec, date);
  if (!state || !state.position) return null;
  const { position, velocity } = state;
  const gmst = gstime(date);
  const look = ecfToLookAngles(geodeticObserver(location), eciToEcf(position, gmst));
  const geodetic = eciToGeodetic(position, gmst);
  const trueAltDeg = look.elevation * RAD_TO_DEG;
  const result = {
    altDeg: refraction ? trueAltDeg + refractionDeg(trueAltDeg) : trueAltDeg,
    azDeg: normalizeDeg(look.azimuth * RAD_TO_DEG),
    rangeKm: look.rangeSat,
    heightKm: geodetic.height,
    speedKmS: Math.hypot(velocity.x, velocity.y, velocity.z),
    latDeg: geodetic.latitude * RAD_TO_DEG,
    lonDeg: normalizeDeg(geodetic.longitude * RAD_TO_DEG + 180) - 180,
    eci: position,
  };
  if (shadow) result.shadow = shadowAt(position, date);
  return result;
}

/**
 * How much of the Sun the Earth hides, seen from the satellite: 0 in full
 * sunlight, 1 in the Earth's shadow (between, the edge of the shadow).
 * A satellite only shines because it reflects sunlight: in the shadow it
 * cannot be seen, even if it is overhead.
 */
function shadowAt(positionEci, date) {
  return shadowFraction(sunPos(jday(date)).rsun, positionEci);
}

/** Whether the Sun is low enough for the sky to be dark at the observer. */
function darkEnough(date, observer) {
  return bodyPosition("Sun", date, observer, { refraction: false }).altDeg < DARK_ENOUGH_SUN_ALT_DEG;
}

/**
 * The satellite's path across the sky around a moment, for drawing a short
 * trail: positions every `stepS` seconds from `beforeS` before to `afterS`
 * after.
 *
 * @returns {Array<{date: Date, altDeg: number, azDeg: number}>}
 */
export function satelliteTrack(record, date, location, { beforeS = 60, afterS = 60, stepS = 10 } = {}) {
  const points = [];
  for (let s = -beforeS; s <= afterS; s += stepS) {
    const when = new Date(date.getTime() + s * 1000);
    const p = satellitePosition(record, when, location);
    if (p) points.push({ date: when, altDeg: p.altDeg, azDeg: p.azDeg });
  }
  return points;
}

/**
 * The next passes of a satellite over the observer: when it rises above the
 * horizon, its highest point and when it sets (true altitudes, without
 * refraction, like the published pass tables).
 *
 * A pass is "visible" (can be seen with the naked eye) while, at the same
 * time, the satellite is at least 10° high, lit by the Sun, and the sky is
 * dark (Sun 6° or more below the horizon). That part of the pass is
 * returned as `visible`: where it appears, its highest point and where it
 * disappears (often in the middle of the sky, when it enters the Earth's
 * shadow).
 *
 * How: the altitude is computed every 20 s; when it changes sign, the exact
 * moment is found by halving the interval (bisection) down to 0.5 s. The
 * highest point is found the same way, with the sign of the altitude's change.
 *
 * @param {{satrec: object}} record from satelliteRecord()
 * @param {Date} from start looking here
 * @param {{latDeg: number, lonDeg: number, heightM?: number}} location
 * @param {{days?: number, maxPasses?: number, onlyVisible?: boolean}} [options]
 * @returns {Array<Pass>}
 *
 * @typedef {{date: Date, altDeg: number, azDeg: number}} PassPoint
 * @typedef {{rise: PassPoint, highest: PassPoint, set: PassPoint,
 *   visible: null | {start: PassPoint, highest: PassPoint, end: PassPoint}}} Pass
 */
export function findPasses(record, from, location, { days = 10, maxPasses = 5, onlyVisible = true } = {}) {
  const STEP_MS = 20_000;
  const end = from.getTime() + days * MS_PER_DAY;
  const observer = toObserver(location);
  const altAt = (ms) => satellitePosition(record, new Date(ms), location, { refraction: false })?.altDeg ?? -90;
  const point = (ms) => {
    const p = satellitePosition(record, new Date(ms), location, { refraction: false });
    return { date: new Date(ms), altDeg: p.altDeg, azDeg: p.azDeg };
  };

  const passes = [];
  let t = from.getTime();
  let previous = altAt(t);
  // A pass already under way: start from its beginning, so it is not cut in half
  if (previous > 0) {
    let back = t;
    while (altAt(back - STEP_MS) > 0 && t - back < 30 * MS_PER_MINUTE) back -= STEP_MS;
    t = back - STEP_MS;
    previous = altAt(t);
  }
  while (t < end && passes.length < maxPasses) {
    const next = t + STEP_MS;
    const alt = altAt(next);
    if (previous <= 0 && alt > 0) {
      const riseMs = crossing(altAt, t, next, 0);
      // Follow the pass until it sets
      let a = next;
      while (altAt(a + STEP_MS) > 0) a += STEP_MS;
      const setMs = crossing(altAt, a, a + STEP_MS, 0);
      const highestMs = peak(altAt, riseMs, setMs);
      const pass = { rise: point(riseMs), highest: point(highestMs), set: point(setMs), visible: null };
      pass.visible = visiblePart(record, location, observer, riseMs, setMs, highestMs, point);
      if (!onlyVisible || pass.visible) passes.push(pass);
      t = setMs + STEP_MS;
      previous = altAt(t);
      continue;
    }
    previous = alt;
    t = next;
  }
  return passes;
}

/** The moment between a and b where f crosses `level` (f(a) and f(b) on different sides). */
function crossing(f, a, b, level) {
  let lo = a;
  let hi = b;
  const below = f(lo) <= level;
  while (hi - lo > 500) {
    const mid = (lo + hi) / 2;
    if (f(mid) <= level === below) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/** Moment of the highest altitude between a and b (one peak): where it stops rising. */
function peak(f, a, b) {
  let lo = a;
  let hi = b;
  while (hi - lo > 500) {
    const mid = (lo + hi) / 2;
    if (f(mid + 250) > f(mid - 250)) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/**
 * The visible part of a pass, or null: high enough, sunlit and dark sky at once.
 * Checked every 5 s, then each edge refined to 0.5 s.
 */
function visiblePart(record, location, observer, riseMs, setMs, highestMs, point) {
  const seen = (ms) => {
    const p = satellitePosition(record, new Date(ms), location, { refraction: false, shadow: true });
    return p.altDeg >= VISIBLE_MIN_ALT_DEG && p.shadow < 0.5 && darkEnough(new Date(ms), observer);
  };
  const STEP = 5_000;
  let startMs = null;
  let endMs = null;
  let wasSeen = false;
  for (let ms = riseMs; ms <= setMs; ms += STEP) {
    const now = seen(ms);
    if (now && !wasSeen && startMs === null) startMs = ms === riseMs ? ms : edge(seen, ms - STEP, ms);
    if (!now && wasSeen && endMs === null) endMs = edge(seen, ms - STEP, ms);
    wasSeen = now;
  }
  if (startMs === null) return null;
  if (endMs === null) endMs = setMs;
  // Highest point of what can be seen: the pass's own, or the closest edge
  const topMs = Math.min(Math.max(highestMs, startMs), endMs);
  return { start: point(startMs), highest: point(topMs), end: point(endMs) };
}

/** Where a yes/no answer changes between a and b, to 0.5 s. */
function edge(test, a, b) {
  let lo = a;
  let hi = b;
  const first = test(lo);
  while (hi - lo > 500) {
    const mid = (lo + hi) / 2;
    if (test(mid) === first) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}
