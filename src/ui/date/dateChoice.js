/**
 * The sky of a special date (step 45): picking any date and time, in the
 * place's own time zone. Pure functions, tested in tests/ui/date/dateChoice.test.js.
 *
 * Dates go from 1600 to 2400. The Sun, Moon and planets are right far
 * beyond that (Astronomy Engine), but the stars' own motion is not applied
 * (src/astro/coordinates.js uses the J2000 catalog positions with
 * precession only): the fastest bright star, Rigil Kentaurus, moves 3.7″ a
 * year, about 0.4° in 400 years. The calendar is the Gregorian one, as
 * Wikidata's dates (step 45's history) and JavaScript's Date use.
 */

export const DATE_LIMITS = { minYear: 1600, maxYear: 2400 };

/** The date and time a moment has on the clocks of a time zone. */
export function zonedParts(date, timeZone) {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    era: "short",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(format.formatToParts(date).map(({ type, value }) => [type, value]));
  const year = Number(parts.year);
  return {
    year: parts.era === "BC" ? 1 - year : year,
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Milliseconds since 1970 of a date and time read as UTC (any year, also before 100). */
function utcMs({ year, month, day, hour = 0, minute = 0, second = 0 }) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);
  return date.getTime();
}

/**
 * The moment when the clocks of a time zone show this date and time.
 * Two passes, because the zone's offset can depend on the moment (summer
 * time, or Montevideo's local mean time before 1908).
 *
 * @param {{year: number, month: number, day: number, hour?: number, minute?: number}} parts
 * @param {string} timeZone like "America/Montevideo"
 */
export function zonedDate(parts, timeZone) {
  const wanted = utcMs(parts);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const shown = utcMs(zonedParts(new Date(guess), timeZone));
    guess += wanted - shown;
  }
  return new Date(guess);
}

/** Midnight at the start of the day a moment falls in, on the zone's clocks. */
export function zonedDayStart(date, timeZone) {
  const { year, month, day } = zonedParts(date, timeZone);
  return zonedDate({ year, month, day }, timeZone);
}

/** Days in a month (1 = January) of the Gregorian calendar. */
export function daysInMonth(year, month) {
  return new Date(utcMs({ year, month: month + 1, day: 0 })).getUTCDate();
}

/** A year kept inside DATE_LIMITS (a whole number). */
export function clampYear(year) {
  const whole = Math.round(Number(year));
  if (!Number.isFinite(whole)) return null;
  return Math.min(DATE_LIMITS.maxYear, Math.max(DATE_LIMITS.minYear, whole));
}

/**
 * The same day and time, some years before or after ("Hace 100 años").
 * The 29th of February of a year that does not have one becomes the 28th.
 */
export function shiftYears(date, years, timeZone) {
  const parts = zonedParts(date, timeZone);
  const year = parts.year + years;
  return zonedDate({ ...parts, year, day: Math.min(parts.day, daysInMonth(year, parts.month)) }, timeZone);
}

/** "1969-07-20": the date of a moment on the zone's clocks, as written in history.json. */
export function isoDay(date, timeZone) {
  const { year, month, day } = zonedParts(date, timeZone);
  const pad = (value, size = 2) => String(value).padStart(size, "0");
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}
