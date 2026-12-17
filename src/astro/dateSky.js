/**
 * The sky of a special date (step 45): what happened in the sky that day.
 * Only calculations; the panel is src/ui/date/datePanel.js.
 *
 * It is "Tonight in 30 seconds" (tonightSky.js, step 32) for the night of
 * the chosen moment (the Moon, the planets that could be seen, and the
 * night's events), plus what happened in daylight that same day: an
 * eclipse of the Sun, or a full or new Moon. The ISS is left out: its
 * orbit is only known for the coming days.
 */

import { eclipseEvents, moonPhaseEvents } from "./skyEvents.js";
import { tonightSky } from "./tonightSky.js";

/** Two events of the same kind this close are the same one, found twice. */
const SAME_EVENT_MS = 60_000;

/**
 * @param {Date} date the moment chosen
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} location
 * @param {object} [sources]
 * @param {Array} [sources.showers] meteor showers from meteors.json
 * @param {Date} [dayStart] midnight at the start of the chosen day, on the
 *   place's clocks (src/ui/date/dateChoice.js); daytime events count from there
 * @returns {ReturnType<typeof tonightSky>} with the day's events added
 */
export function dateSky(date, location, { showers = [] } = {}, dayStart = null) {
  const sky = tonightSky(date, location, { showers, issRecord: null });
  if (dayStart && dayStart < sky.night.sunset) {
    const daytime = [...moonPhaseEvents(dayStart, sky.night.sunset), ...eclipseEvents(dayStart, sky.night.sunset, location)].filter(
      (event) => event.date >= dayStart && event.date < sky.night.sunset,
    );
    const known = (event) =>
      sky.events.some((other) => other.type === event.type && Math.abs(other.date - event.date) < SAME_EVENT_MS);
    sky.events = [...daytime.filter((event) => !known(event)), ...sky.events].sort((a, b) => a.date - b.date);
  }
  return sky;
}

/**
 * The next eclipse that can be seen from the place, from a moment on
 * ("Próximo eclipse" in the date panel), looking up to `years` ahead.
 *
 * @returns {object | null} the event (eclipseEvents in skyEvents.js), or null
 */
export function nextEclipse(from, location, years = 3) {
  const to = new Date(from.getTime() + years * 365.25 * 86_400_000);
  return eclipseEvents(from, to, location).find((event) => event.date >= from) ?? null;
}
