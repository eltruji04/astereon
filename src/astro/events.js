/**
 * When an object rises, sets and is highest in the sky, computed with
 * Astronomy Engine (v2.1.19, MIT). Used by the object card.
 *
 * Words used here:
 * - Rise / set: the object crosses the horizon. Astronomy Engine includes
 *   refraction (the air lifts objects about 0.57° near the horizon), and for
 *   the Sun and the Moon it uses the top edge of the disk, like almanacs do.
 * - Culmination: the object crosses the meridian (the north-south line
 *   overhead). That is its highest point of the day. Its hour angle is 0 h.
 *
 * Functions used (checked against astronomy.d.ts of v2.1.19):
 * - SearchRiseSet(body, observer, direction, dateStart, limitDays)
 * - SearchHourAngle(body, observer, hourAngle, dateStart, direction)
 * - DefineStar(body, ra, dec, distanceLightYears): lets the functions above
 *   work for a star too, given its J2000 coordinates (the catalog's).
 * - Equator, Horizon, Constellation
 */

import {
  Body,
  Constellation,
  DefineStar,
  Equator,
  Horizon,
  SearchHourAngle,
  SearchRiseSet,
} from "astronomy-engine";
import { toObserver } from "./solarSystem.js";

/**
 * Astronomy Engine has 8 slots for user-defined stars. One is enough:
 * the card shows one object at a time.
 */
const STAR_SLOT = Body.Star1;

/**
 * Stars are so far away that their distance changes nothing here (it only
 * matters for light travel time and parallax). Any large value works.
 */
const STAR_DISTANCE_LY = 1000;

/**
 * @typedef {{kind: "star", raHours: number, decDeg: number} | {kind: "body", id: string}} Target
 *   A catalog star (J2000 coordinates) or a Solar System body (Astronomy Engine id).
 */

/** The Astronomy Engine body for a target. */
function toAeBody(target) {
  if (target.kind === "body") return target.id;
  DefineStar(STAR_SLOT, target.raHours, target.decDeg, STAR_DISTANCE_LY);
  return STAR_SLOT;
}

/** Apparent altitude with refraction, as drawn on the sky. */
function altitudeDeg(aeBody, date, observer) {
  const equatorial = Equator(aeBody, date, observer, true, true);
  return Horizon(date, observer, equatorial.ra, equatorial.dec, "normal").altitude;
}

/**
 * The constellation an object is in (official IAU boundaries).
 * Astronomy Engine returns the Latin name, like "Carina".
 *
 * @param {Target} target
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} location
 * @returns {{symbol: string, name: string}} e.g. { symbol: "Car", name: "Carina" }
 */
export function constellationOf(target, date, location) {
  // Constellation() expects J2000 coordinates: catalog stars already are;
  // for bodies, ofdate = false gives J2000.
  const { raHours, decDeg } =
    target.kind === "star"
      ? target
      : (() => {
          const eq = Equator(target.id, date, toObserver(location), false, true);
          return { raHours: eq.ra, decDeg: eq.dec };
        })();
  const { symbol, name } = Constellation(raHours, decDeg);
  return { symbol, name };
}

/**
 * The culmination closest to `date`, before or after it.
 *
 * @param {Target} target
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} location
 * @returns {{date: Date, altDeg: number, past: boolean}}
 */
export function nearestCulmination(target, date, location) {
  const aeBody = toAeBody(target);
  const observer = toObserver(location);
  const next = SearchHourAngle(aeBody, observer, 0, date, +1);
  const previous = SearchHourAngle(aeBody, observer, 0, date, -1);
  const past = date - previous.time.date < next.time.date - date;
  const event = past ? previous : next;
  return { date: event.time.date, altDeg: event.hor.altitude, past };
}

/**
 * Next rise or set within a day, or null if there is none
 * (the object stays above, or below, the horizon all day).
 *
 * @param {Target} target
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} location
 * @param {"rise" | "set"} which
 * @returns {Date | null}
 */
export function nextRiseSet(target, date, location, which) {
  const time = SearchRiseSet(toAeBody(target), toObserver(location), which === "rise" ? +1 : -1, date, 1);
  return time ? time.date : null;
}

/**
 * What matters for observing tonight: is the object up now, and when does
 * it set (if it is up) or rise (if it is down) before the next sunrise.
 *
 * @param {Target} target
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} location
 * @returns {{up: boolean, event:
 *   {type: "set" | "rise", date: Date} | {type: "allNight"} | {type: "notTonight"}}}
 *   allNight: up now and does not set before sunrise.
 *   notTonight: below the horizon and does not rise before sunrise.
 *   For the Sun the night does not apply: it gets its next rise or set.
 */
export function tonight(target, date, location) {
  const observer = toObserver(location);
  const up = altitudeDeg(toAeBody(target), date, observer) > 0;
  const when = nextRiseSet(target, date, location, up ? "set" : "rise");

  const isSun = target.kind === "body" && target.id === "Sun";
  const sunrise = isSun ? null : nextRiseSet({ kind: "body", id: "Sun" }, date, location, "rise");
  const beforeSunrise = when && (isSun || !sunrise || when < sunrise);

  if (beforeSunrise) return { up, event: { type: up ? "set" : "rise", date: when } };
  return { up, event: { type: up ? "allNight" : "notTonight" } };
}
