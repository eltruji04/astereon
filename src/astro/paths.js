/**
 * Step 42: an object's path across the sky during one night, and the
 * timelapse that plays the night in a few seconds. Only numbers and dates:
 * the drawing is in src/render/skyPath.js and src/render/trails.js.
 */

import { nightAround } from "./events.js";

/** One point of a path every 5 minutes: smooth enough at any zoom of a phone. */
export const PATH_STEP_MS = 5 * 60_000;

/** The whole night (sunset to sunrise) plays in 20 seconds. */
export const PLAY_NIGHT_MS = 20_000;

/**
 * Where an object is during a stretch of time, every `stepMs` (the last
 * point exactly at `to`).
 *
 * @param {(date: Date) => {altDeg: number, azDeg: number}} positionAt
 * @param {Date} from
 * @param {Date} to
 * @returns {Array<{date: Date, altDeg: number, azDeg: number}>}
 */
export function samplePath(positionAt, from, to, stepMs = PATH_STEP_MS) {
  const points = [];
  for (let ms = +from; ms < +to; ms += stepMs) points.push(pointAt(positionAt, new Date(ms)));
  points.push(pointAt(positionAt, new Date(to)));
  return points;
}

function pointAt(positionAt, date) {
  const { altDeg, azDeg } = positionAt(date);
  return { date, altDeg, azDeg };
}

/**
 * The whole hours of the clock between two moments, in a time zone. Most
 * zones are a whole number of hours from UTC, but some are not (India is
 * UTC+5:30): this looks for the moments when the local minutes are 0,
 * checking every quarter of an hour.
 *
 * @param {Date} from
 * @param {Date} to
 * @param {string} timeZone like "America/Montevideo"
 * @returns {Array<{date: Date, hour: number}>} hour: 0 to 23, local
 */
export function wholeHours(from, to, timeZone) {
  const QUARTER_MS = 15 * 60_000;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const hours = [];
  for (let ms = Math.ceil(+from / QUARTER_MS) * QUARTER_MS; ms <= +to; ms += QUARTER_MS) {
    const [hour, minute] = parts.format(new Date(ms)).split(":").map(Number);
    if (minute === 0) hours.push({ date: new Date(ms), hour });
  }
  return hours;
}

/**
 * What the timelapse plays when ▶ is pressed at `date`: from that moment
 * to sunrise if it is night; from sunset to sunrise of the coming night if
 * it is day (or already sunrise). It always goes at the same speed, the
 * whole night in PLAY_NIGHT_MS.
 *
 * @param {Date} date the moment the sky shows
 * @param {{latDeg: number, lonDeg: number}} location
 * @returns {{start: Date, end: Date, rate: number}} rate: sky milliseconds per real millisecond
 */
export function playRange(date, location) {
  let night = nightAround(date, location);
  // Paused right at sunrise (or a minute before): the next night
  if (+date >= +night.sunrise - 60_000) night = nightAround(new Date(+night.sunrise + 60_000), location);
  const start = +date >= +night.sunset && +date < +night.sunrise ? date : night.sunset;
  return { start: new Date(start), end: night.sunrise, rate: (night.sunrise - night.sunset) / PLAY_NIGHT_MS };
}

/** The sky's moment `elapsedMs` real milliseconds after pressing ▶ (it stops at sunrise). */
export function playTime(range, elapsedMs) {
  return new Date(Math.min(+range.end, +range.start + elapsedMs * range.rate));
}
