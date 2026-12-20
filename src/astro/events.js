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
 * - SearchAltitude(body, observer, direction, dateStart, limitDays, altitude):
 *   when a body's center reaches an altitude (without refraction), used for
 *   the twilight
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
  SearchAltitude,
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
 *   {type: "set" | "rise", date: Date} | {type: "allNight" | "untilDawn"} | {type: "notTonight"}}}
 *   allNight: up since the last sunset and does not set before sunrise.
 *   untilDawn: up now, does not set before sunrise, but rose after sunset
 *   (Jupiter rising at midnight is not up "all night").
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
  if (!up) return { up, event: { type: "notTonight" } };
  const sunset = SearchRiseSet(Body.Sun, observer, -1, date, -1);
  const upAtSunset = !sunset || altitudeDeg(toAeBody(target), sunset.date, observer) > 0;
  return { up, event: { type: upAtSunset ? "allNight" : "untilDawn" } };
}

/**
 * The Sun's altitude when the sky becomes fully dark: astronomical
 * twilight ends when the Sun is 18° below the horizon. Before that, some
 * sunlight still brightens the sky and hides the faintest objects.
 */
export const DARK_SUN_ALT_DEG = -18;

const DAY_MS = 86_400_000;

/**
 * The night around a moment (the coming one, if the Sun is up): when the
 * Sun sets, when the sky gets fully dark and light again, and when the
 * Sun rises. Used by the time control.
 *
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} location
 * @returns {{sunset: Date, sunrise: Date, darkFrom: Date | null, darkTo: Date | null}}
 *   darkFrom/darkTo are null if the Sun never gets 18° below the horizon
 *   that night (it does not happen in Montevideo, but it does in summer
 *   far from the equator)
 */
export function nightAround(date, location) {
  const sun = { kind: "body", id: "Sun" };
  const observer = toObserver(location);
  let sunset;
  let sunrise;
  if (altitudeDeg(Body.Sun, date, observer) > 0) {
    // Daytime: the night that comes
    sunset = nextRiseSet(sun, date, location, "set");
    sunrise = nextRiseSet(sun, sunset, location, "rise");
  } else {
    // Night: the sunset before now is the first one in the day before the next sunrise
    sunrise = nextRiseSet(sun, date, location, "rise");
    sunset = nextRiseSet(sun, new Date(sunrise - DAY_MS), location, "set");
  }

  const darkStart = SearchAltitude(Body.Sun, observer, -1, sunset, 1, DARK_SUN_ALT_DEG);
  const darkFrom = darkStart && darkStart.date < sunrise ? darkStart.date : null;
  const darkTo = darkFrom ? SearchAltitude(Body.Sun, observer, +1, darkFrom, 1, DARK_SUN_ALT_DEG).date : null;
  return { sunset, sunrise, darkFrom, darkTo };
}

/**
 * Every night that overlaps a stretch of time, in order: what the time
 * control's bar shows when it spans more than one night.
 *
 * @param {Date} from
 * @param {Date} to
 * @param {{latDeg: number, lonDeg: number}} location
 * @returns {Array<{sunset: Date, sunrise: Date, darkFrom: Date | null, darkTo: Date | null}>}
 */
export function nightsBetween(from, to, location) {
  const nights = [];
  // The night around `from` (or the coming one, if the Sun is up)
  let night = nightAround(from, location);
  while (night.sunset < to) {
    if (night.sunrise > from) nights.push(night);
    // One hour after sunrise the Sun is up: the next call gives the next night
    night = nightAround(new Date(+night.sunrise + 3_600_000), location);
  }
  return nights;
}
