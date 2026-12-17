/**
 * "Tonight in 30 seconds" (step 32): what is worth looking at during one
 * night, seen from the FING. Only calculations; the panel is
 * src/ui/tonight/tonightScreen.js and the night's note (which adds the weather) is
 * src/ui/tonight/nightNote.js.
 *
 * - The night: sunset, full darkness (Sun below −18°) and sunrise, from
 *   nightAround() in events.js.
 * - The Moon: how lit it is, whether it grows or shrinks, and when it is up
 *   during the night.
 * - The planets that can be seen: at least 10° high with the Sun at least
 *   6° below the horizon (the same rule as the ISS's visible passes and the
 *   conjunctions), from when to when, and their highest point.
 * - Tonight's events (step 31): meteor shower maxima, conjunctions,
 *   eclipses, full and new Moons, and the ISS's visible passes.
 *
 * Everything is sampled every 10 minutes between sunset and sunrise: the
 * times are rounded to that, which is plenty for "from 20:30 to 00:40".
 * Rise and set times come from Astronomy Engine (events.js), exact.
 */

import { Body, Illumination, MoonPhase } from "astronomy-engine";
import { DARK_SUN_ALT_DEG, nextRiseSet, nightAround } from "./events.js";
import { DARK_ENOUGH_SUN_ALT_DEG, VISIBLE_MIN_ALT_DEG, findPasses } from "./satellites.js";
import { skyEvents } from "./skyEvents.js";
import { solarSystemPositions } from "./solarSystem.js";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Sampling step through the night. */
export const STEP_MIN = 10;

/** A planet must be visible at least this long to be listed. */
export const MIN_VISIBLE_MIN = 30;

// Uranus and Neptune too (step 40): the summary says they need binoculars
const PLANETS = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];

/**
 * @typedef {{date: Date, altDeg: number, azDeg: number}} SkyPoint
 * @typedef {{from: Date, to: Date, best: SkyPoint}} Window
 *   from/to: first and last sample when it can be seen; best: its highest sample then
 */

/**
 * Everything worth knowing about one night.
 *
 * @param {Date} date any moment of the night (or of the day before it: then it is the coming night)
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} location
 * @param {object} [sources]
 * @param {Array} [sources.showers] meteor showers from meteors.json
 * @param {object | null} [sources.issRecord] the ISS's orbit (satellites.js)
 * @returns {{
 *   night: {sunset: Date, sunrise: Date, darkFrom: Date | null, darkTo: Date | null},
 *   moon: {litPct: number, waxing: boolean, rise: Date | null, set: Date | null,
 *     up: Array<{from: Date, to: Date}>, darkUpFraction: number, window: Window | null},
 *   planets: Array<{id: string, mag: number} & Window>,
 *   events: Array<object>,
 * }}
 */
export function tonightSky(date, location, { showers = [], issRecord = null } = {}) {
  const night = nightAround(date, location);
  const samples = sampleNight(night, location);

  const visible = (sample, body) =>
    sample.sun.altDeg <= DARK_ENOUGH_SUN_ALT_DEG && body.altDeg >= VISIBLE_MIN_ALT_DEG;

  // Planets: when they can be seen, brightest first
  const planets = [];
  for (const id of PLANETS) {
    const window = windowOf(samples, (s) => s.bodies[id], visible);
    if (!window || window.to - window.from < MIN_VISIBLE_MIN * MINUTE_MS) continue;
    const mag = samples.find((s) => s.date >= window.best.date).bodies[id].mag;
    planets.push({ id, mag, ...window });
  }
  planets.sort((a, b) => a.mag - b.mag);

  return {
    night,
    moon: moonTonight(night, samples, location, visible),
    planets,
    events: eventsTonight(night, location, { showers, issRecord }),
  };
}

/** The Sun, Moon and planets every STEP_MIN minutes from sunset to sunrise. */
function sampleNight({ sunset, sunrise }, location) {
  const samples = [];
  for (let t = sunset.getTime(); t <= sunrise.getTime(); t += STEP_MIN * MINUTE_MS) {
    const date = new Date(t);
    const positions = solarSystemPositions(date, location);
    const bodies = Object.fromEntries(positions.map((p) => [p.id, p]));
    samples.push({ date, sun: bodies.Sun, bodies });
  }
  return samples;
}

/**
 * The stretch of the night when something can be seen, and its highest
 * point then. A body visible twice in one night (it would have to set and
 * rise again) is not possible for the planets; the stretch covers both.
 */
function windowOf(samples, positionOf, visible) {
  let from = null;
  let to = null;
  let best = null;
  for (const sample of samples) {
    const p = positionOf(sample);
    if (!visible(sample, p)) continue;
    from ??= sample.date;
    to = sample.date;
    if (!best || p.altDeg > best.altDeg) best = { date: sample.date, altDeg: p.altDeg, azDeg: p.azDeg };
  }
  return best ? { from, to, best } : null;
}

/**
 * The Moon tonight: lit fraction (at the middle of the night), whether it
 * is growing, its rise and set between sunset and sunrise, and which part
 * of the dark hours it is up (it brightens the sky and hides faint stars).
 * `up` gives when it is above the horizon, to the sample.
 */
function moonTonight(night, samples, location, visible) {
  const middle = new Date((night.sunset.getTime() + night.sunrise.getTime()) / 2);
  const litPct = Math.round(Illumination(Body.Moon, middle).phase_fraction * 100);
  // MoonPhase: 0° new, 90° first quarter, 180° full, 270° last quarter
  const waxing = MoonPhase(middle) < 180;
  const moon = { kind: "body", id: "Moon" };
  const between = (d) => (d && d > night.sunset && d < night.sunrise ? d : null);
  const rise = between(nextRiseSet(moon, night.sunset, location, "rise"));
  const set = between(nextRiseSet(moon, night.sunset, location, "set"));

  const dark = samples.filter((s) => s.sun.altDeg <= darkSunLimit(night));
  const darkUp = dark.filter((s) => s.bodies.Moon.altDeg > 0).length;
  return {
    litPct,
    waxing,
    rise,
    set,
    up: intervalsOf(samples, (s) => s.bodies.Moon.altDeg > 0),
    darkUpFraction: dark.length ? darkUp / dark.length : 0,
    window: windowOf(samples, (s) => s.bodies.Moon, visible),
  };
}

/** The stretches of the night (to the sample) when something is true, like "the Moon is up". */
function intervalsOf(samples, test) {
  const intervals = [];
  for (const sample of samples) {
    if (!test(sample)) continue;
    const last = intervals.at(-1);
    if (last && sample.date - last.to <= STEP_MIN * MINUTE_MS) last.to = sample.date;
    else intervals.push({ from: sample.date, to: sample.date });
  }
  return intervals;
}

/**
 * The Sun's altitude that counts as dark: −18° (full darkness), or −12°
 * the nights it never gets that low (not in Montevideo, but the code
 * should not break elsewhere).
 */
function darkSunLimit(night) {
  return night.darkFrom ? DARK_SUN_ALT_DEG : -12;
}

/**
 * The events (step 31) that happen tonight, between sunset and sunrise:
 * the events panel's own list, cut to this night.
 */
function eventsTonight(night, location, { showers, issRecord }) {
  // From a day before: a shower whose maximum is in the afternoon has its best moment tonight
  const from = new Date(night.sunset.getTime() - DAY_MS);
  const days = (night.sunrise - from) / DAY_MS + 1;
  const events = skyEvents(from, location, { showers, issRecord: null }, days).filter(
    (event) => event.date >= night.sunset && event.date <= night.sunrise,
  );
  // ISS passes: all of tonight's (the events panel lists only the next 3)
  if (issRecord) {
    const passes = findPasses(issRecord, night.sunset, location, { days: (night.sunrise - night.sunset) / DAY_MS });
    for (const pass of passes) {
      if (pass.visible.highest.date <= night.sunrise) {
        events.push({ type: "issPass", date: pass.visible.highest.date, pass });
      }
    }
  }
  return events.sort((a, b) => a.date - b.date);
}

