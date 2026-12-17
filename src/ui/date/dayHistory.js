/**
 * The sky of a special date (step 45): what happened in astronomy and
 * spaceflight on the chosen day, from public/data/history.json
 * (scripts/data/build_history.py). Pure, tested in tests/ui/date/dayHistory.test.js.
 *
 * - That very day (same year): "Ese mismo día".
 * - The same day of other years: "Un 20 de julio".
 * - If nothing happened on that day of the year: the closest facts, up to
 *   a week before or after ("Cerca de esa fecha").
 */

import { isoDay } from "./dateChoice.js";

/** How far "close to that date" goes, in days. */
export const NEARBY_DAYS = 7;
/** At most this many close facts are shown. */
export const NEARBY_MAX = 3;

const DAY_MS = 86_400_000;

/** Day of a (leap) year, 0 to 365, from "MM-DD": so the 29th of February has its place. */
function dayOfYear(monthDay) {
  const [month, day] = monthDay.split("-").map(Number);
  return (Date.UTC(2000, month - 1, day) - Date.UTC(2000, 0, 1)) / DAY_MS;
}

/** Days from one "MM-DD" to another, the short way around the year (−183 to 183). */
function daysBetween(fromMonthDay, toMonthDay) {
  const diff = dayOfYear(toMonthDay) - dayOfYear(fromMonthDay);
  return ((diff + 549) % 366) - 183;
}

/**
 * @param {Array<{date: string}>} items from history.json, sorted by day of the year
 * @param {Date} date the moment chosen
 * @param {string} timeZone the place's
 * @returns {{exact: Array, sameDay: Array, nearby: Array<{item: object, days: number}>}}
 *   nearby is only filled when exact and sameDay are empty; days: + after, − before
 */
export function historyFor(items, date, timeZone) {
  const day = isoDay(date, timeZone);
  const monthDay = day.slice(5);
  const exact = items.filter((item) => item.date === day);
  const sameDay = items
    .filter((item) => item.date.slice(5) === monthDay && item.date !== day)
    .sort((a, b) => a.date.localeCompare(b.date));
  let nearby = [];
  if (exact.length === 0 && sameDay.length === 0) {
    nearby = items
      .map((item) => ({ item, days: daysBetween(monthDay, item.date.slice(5)) }))
      .filter(({ days }) => Math.abs(days) <= NEARBY_DAYS)
      .sort((a, b) => Math.abs(a.days) - Math.abs(b.days) || a.item.date.localeCompare(b.item.date))
      .slice(0, NEARBY_MAX);
  }
  return { exact, sameDay, nearby };
}
