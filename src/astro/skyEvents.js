/**
 * Sky events (step 31): what is coming in the next months, seen from the
 * FING. Only calculations; the panel is src/ui/events/eventsPanel.js.
 *
 * - Meteor showers: from the IMO table (public/data/meteors.json). The
 *   maximum comes as a solar longitude; here it becomes a moment.
 * - Full and new Moon.
 * - Eclipses of the Sun and the Moon that can be seen from here.
 * - Conjunctions: the Moon and a planet, or two planets, less than 3°
 *   apart, at a moment when both can be seen in a dark sky.
 * - Passes of the ISS (src/astro/satellites.js).
 *
 * Astronomy Engine (MIT) does the heavy lifting: positions, Moon phases and
 * eclipses. Checked against NASA (eclipses), the US Naval Observatory (Moon
 * phases) and the IMO's own times (shower maxima): tests/astro/skyEvents.test.js.
 */

import {
  Body,
  Equator,
  GeoVector,
  Horizon,
  Illumination,
  SearchLocalSolarEclipse,
  SearchLunarEclipse,
  SearchMoonQuarter,
  NextMoonQuarter,
} from "astronomy-engine";
import { DEG_TO_RAD, RAD_TO_DEG, normalizeDeg } from "./angles.js";
import { createSkyContext, starToHorizontal } from "./coordinates.js";
import { nightsBetween } from "./events.js";
import { findPasses } from "./satellites.js";
import { toObserver } from "./solarSystem.js";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** How far ahead the events list looks (chosen in step 31): about 3 months. */
export const EVENT_WINDOW_DAYS = 90;

/** Conjunctions closer than this, in degrees, are listed. */
export const CONJUNCTION_MAX_DEG = 3;

/** For a conjunction to count as visible: both this high, with the Sun this low. */
const VISIBLE_ALT_DEG = 10;
const DARK_SUN_ALT_DEG = -6;

/** Obliquity of the ecliptic at J2000.0 (IAU 1976), for solar longitudes. */
const OBLIQUITY_J2000_RAD = 23.4392911 * DEG_TO_RAD;

/** Mean motion of the Sun along the ecliptic, degrees per day. */
const SUN_DEG_PER_DAY = 0.9856;

// ---------------------------------------------------------------------------
// Meteor showers

/**
 * The Sun's ecliptic longitude seen from the Earth, for the equinox J2000.0:
 * the "solar longitude" (λ⊙) meteor calendars use to date shower maxima.
 * The Sun's direction (with aberration) in J2000 equatorial axes is turned
 * by the obliquity into ecliptic axes.
 */
export function solarLongitudeJ2000Deg(date) {
  const v = GeoVector(Body.Sun, date, true);
  const y = v.y * Math.cos(OBLIQUITY_J2000_RAD) + v.z * Math.sin(OBLIQUITY_J2000_RAD);
  return normalizeDeg(Math.atan2(y, v.x) * RAD_TO_DEG);
}

/**
 * The first moment at or after `from` when the solar longitude is `lonDeg`.
 * The Sun moves about 0.9856° a day: a first guess from that, then three
 * corrections (Newton's method) bring it within seconds.
 */
export function momentOfSolarLongitude(lonDeg, from) {
  const ahead = (lonDeg - solarLongitudeJ2000Deg(from) + 360) % 360;
  let t = from.getTime() + (ahead / SUN_DEG_PER_DAY) * DAY_MS;
  for (let i = 0; i < 3; i++) {
    const diff = ((lonDeg - solarLongitudeJ2000Deg(new Date(t)) + 540) % 360) - 180;
    t += (diff / SUN_DEG_PER_DAY) * DAY_MS;
  }
  return new Date(t);
}

/**
 * The meteor showers whose maximum falls between `from` and `to` and whose
 * radiant rises over the observer in the dark (the Quadrantids, for
 * example, never do from Montevideo), with how they look from here on the
 * night of the maximum:
 * - the radiant's highest altitude while the sky is dark (Sun below −18°,
 *   or below −12° in midsummer, when the sky never gets fully dark);
 * - how many meteors an observer would see per hour under a very dark sky:
 *   the ZHR times the sine of that altitude (the zenith correction the IMO
 *   uses to compute the ZHR, applied backwards). In the city, far fewer;
 * - how lit the Moon is and whether it is up then.
 *
 * @param {Array} showers from meteors.json
 * @returns {Array<{type: "meteors", shower: object, date: Date, night: {from: Date, to: Date},
 *   radiantMaxAltDeg: number, radiantMaxAt: Date, ratePerHour: number | null, moonLitPct: number, moonUp: boolean}>}
 */
export function meteorShowerEvents(showers, from, to, location) {
  const events = [];
  for (const shower of showers) {
    // A maximum a few hours before `from` still counts: its night may be tonight
    const peak = momentOfSolarLongitude(shower.peakSolarLonDeg, new Date(from.getTime() - 12 * HOUR_MS));
    if (peak > to) continue;
    const night = darkestNightNear(peak, location);
    const radiant = { raHours: shower.radiant.raDeg / 15, decDeg: shower.radiant.decDeg };
    let best = { altDeg: -90, date: night.from };
    for (let t = night.from.getTime(); t <= night.to.getTime(); t += 10 * MINUTE_MS) {
      const date = new Date(t);
      const { altDeg } = starToHorizontal(radiant, createSkyContext(date, location, { refraction: false }));
      if (altDeg > best.altDeg) best = { altDeg, date };
    }
    // A radiant that never rises over us in the dark: nothing to see from here
    if (best.altDeg <= 0) continue;
    const moonLitPct = Math.round(Illumination(Body.Moon, best.date).phase_fraction * 100);
    const moonUp = bodyAltDeg(Body.Moon, best.date, location) > 0;
    events.push({
      type: "meteors",
      shower,
      date: best.date,
      peak,
      night,
      radiantMaxAltDeg: best.altDeg,
      ratePerHour: shower.zhr === null ? null : Math.round(shower.zhr * Math.sin(best.altDeg * DEG_TO_RAD)),
      moonLitPct,
      moonUp,
    });
  }
  return events;
}

/**
 * The dark part of the night whose middle is closest to a moment: Sun
 * below −18°, or below −12° if it never gets that low (midsummer).
 */
function darkestNightNear(date, location) {
  const nights = nightsBetween(new Date(date.getTime() - DAY_MS), new Date(date.getTime() + DAY_MS), location);
  const middle = (n) => (n.sunset.getTime() + n.sunrise.getTime()) / 2;
  const night = nights.reduce((a, b) => (Math.abs(middle(a) - date) <= Math.abs(middle(b) - date) ? a : b));
  if (night.darkFrom && night.darkTo) return { from: night.darkFrom, to: night.darkTo };
  // No full darkness: use the hours with the Sun 12° or more below the horizon
  const dark = (t) => bodyAltDeg(Body.Sun, new Date(t), location) < -12;
  let a = night.sunset.getTime();
  let b = night.sunrise.getTime();
  while (a < b && !dark(a)) a += 10 * MINUTE_MS;
  while (b > a && !dark(b)) b -= 10 * MINUTE_MS;
  return a < b ? { from: new Date(a), to: new Date(b) } : { from: night.sunset, to: night.sunrise };
}

// ---------------------------------------------------------------------------
// Moon phases

/** Full and new Moons between two moments. */
export function moonPhaseEvents(from, to) {
  const events = [];
  let quarter = SearchMoonQuarter(from);
  while (quarter.time.date <= to) {
    if (quarter.quarter === 0 || quarter.quarter === 2) {
      events.push({ type: "moonPhase", phase: quarter.quarter === 0 ? "new" : "full", date: quarter.time.date });
    }
    quarter = NextMoonQuarter(quarter);
  }
  return events;
}

// ---------------------------------------------------------------------------
// Eclipses

/**
 * Eclipses of the Moon and the Sun between two moments that can be seen
 * from the observer: the Moon above the horizon at the middle of a lunar
 * eclipse, the Sun above the horizon at the moment of greatest eclipse.
 */
export function eclipseEvents(from, to, location) {
  const observer = toObserver(location);
  const events = [];
  for (const lunar of lunarEclipsesBetween(from, to)) {
    const moonAltDeg = bodyAltDeg(Body.Moon, lunar.date, location);
    if (moonAltDeg > 0) events.push({ ...lunar, moonAltDeg });
  }
  for (
    let solar = SearchLocalSolarEclipse(from, observer);
    solar.peak.time.date <= to;
    solar = SearchLocalSolarEclipse(solar.peak.time.AddDays(10), observer)
  ) {
    if (solar.peak.altitude <= 0) continue;
    events.push({
      type: "solarEclipse",
      kind: solar.kind, // seen from here: "partial", "annular" or "total"
      date: solar.peak.time.date,
      begin: solar.partial_begin.time.date,
      end: solar.partial_end.time.date,
      sunAltDeg: solar.peak.altitude,
      obscuration: solar.obscuration,
    });
  }
  return events.sort((a, b) => a.date - b.date);
}

/**
 * Every lunar eclipse between two moments, wherever it is seen from: the
 * middle, and the start and end of the penumbral phase (when the Moon
 * enters and leaves the Earth's faint outer shadow).
 */
export function lunarEclipsesBetween(from, to) {
  const eclipses = [];
  for (let lunar = SearchLunarEclipse(from); lunar.peak.date <= to; lunar = SearchLunarEclipse(lunar.peak.AddDays(10))) {
    eclipses.push({
      type: "lunarEclipse",
      kind: lunar.kind, // "penumbral", "partial" or "total"
      date: lunar.peak.date,
      begin: new Date(lunar.peak.date.getTime() - lunar.sd_penum * MINUTE_MS),
      end: new Date(lunar.peak.date.getTime() + lunar.sd_penum * MINUTE_MS),
    });
  }
  return eclipses;
}

// ---------------------------------------------------------------------------
// Conjunctions

const CONJUNCTION_BODIES = ["Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"];

/** Angle between two directions given as right ascension (hours) and declination (degrees). */
export function separationDeg(a, b) {
  const cos =
    Math.sin(a.dec * DEG_TO_RAD) * Math.sin(b.dec * DEG_TO_RAD) +
    Math.cos(a.dec * DEG_TO_RAD) * Math.cos(b.dec * DEG_TO_RAD) * Math.cos((a.ra - b.ra) * 15 * DEG_TO_RAD);
  return Math.acos(Math.min(1, cos)) * RAD_TO_DEG;
}

/**
 * Pairs of bodies (the Moon and the planets) that come within
 * CONJUNCTION_MAX_DEG of each other between two moments, as seen from the
 * observer (for the Moon, that differs by up to 1° from the Earth's center).
 * For each close approach, the moment shown is the one with the smallest
 * separation while both are at least 10° high in a dark sky (Sun below
 * −6°), within a day of the closest approach. If there is none (too close
 * to the Sun, or below the horizon all night), it is left out.
 */
export function conjunctionEvents(from, to, location, { maxSepDeg = CONJUNCTION_MAX_DEG } = {}) {
  const observer = toObserver(location);
  const STEP = 3 * HOUR_MS;
  const times = [];
  for (let t = from.getTime(); t <= to.getTime(); t += STEP) times.push(new Date(t));
  const at = (body, date) => Equator(body, date, observer, true, true);
  const series = Object.fromEntries(CONJUNCTION_BODIES.map((body) => [body, times.map((t) => at(body, t))]));
  const events = [];
  for (let i = 0; i < CONJUNCTION_BODIES.length; i++) {
    for (let j = i + 1; j < CONJUNCTION_BODIES.length; j++) {
      const [a, b] = [CONJUNCTION_BODIES[i], CONJUNCTION_BODIES[j]];
      const sep = times.map((_, k) => separationDeg(series[a][k], series[b][k]));
      for (let k = 1; k < sep.length - 1; k++) {
        if (!(sep[k] <= sep[k - 1] && sep[k] < sep[k + 1] && sep[k] < maxSepDeg + 1)) continue;
        const best = bestVisibleMoment(a, b, times[k], location, observer);
        if (best && best.sepDeg <= maxSepDeg) events.push({ type: "conjunction", bodies: [a, b], ...best });
      }
    }
  }
  return events;
}

/** Within a day of `near`, every 15 minutes: the visible moment with the smallest separation. */
function bestVisibleMoment(a, b, near, location, observer) {
  let best = null;
  for (let t = near.getTime() - DAY_MS; t <= near.getTime() + DAY_MS; t += 15 * MINUTE_MS) {
    const date = new Date(t);
    if (bodyAltDeg(Body.Sun, date, location) > DARK_SUN_ALT_DEG) continue;
    const pa = Equator(a, date, observer, true, true);
    const pb = Equator(b, date, observer, true, true);
    const ha = Horizon(date, observer, pa.ra, pa.dec);
    const hb = Horizon(date, observer, pb.ra, pb.dec);
    if (ha.altitude < VISIBLE_ALT_DEG || hb.altitude < VISIBLE_ALT_DEG) continue;
    const sepDeg = separationDeg(pa, pb);
    if (!best || sepDeg < best.sepDeg) best = { date, sepDeg, altDeg: (ha.altitude + hb.altitude) / 2, azDeg: ha.azimuth };
  }
  return best;
}

// ---------------------------------------------------------------------------
// ISS passes

/** The ISS's next visible passes (step 27), as events: only the next 3, so they do not fill the list. */
export const ISS_PASSES_LISTED = 3;

export function issPassEvents(record, from, location) {
  if (!record) return [];
  return findPasses(record, from, location, { days: 10, maxPasses: ISS_PASSES_LISTED }).map((pass) => ({
    type: "issPass",
    date: pass.visible.highest.date,
    pass,
  }));
}

// ---------------------------------------------------------------------------

/** True altitude of a body (no refraction), in degrees. */
function bodyAltDeg(body, date, location) {
  const observer = toObserver(location);
  const eq = Equator(body, date, observer, true, true);
  return Horizon(date, observer, eq.ra, eq.dec).altitude;
}

/**
 * Everything, sorted by date: what the events panel lists.
 *
 * @param {{showers: Array, issRecord: object | null}} sources
 */
export function skyEvents(from, location, { showers = [], issRecord = null } = {}, days = EVENT_WINDOW_DAYS) {
  const to = new Date(from.getTime() + days * DAY_MS);
  return [
    ...meteorShowerEvents(showers, from, to, location),
    ...moonPhaseEvents(from, to),
    ...eclipseEvents(from, to, location),
    ...conjunctionEvents(from, to, location),
    ...issPassEvents(issRecord, from, location),
  ]
    .filter((event) => event.date >= new Date(from.getTime() - 12 * HOUR_MS))
    .sort((a, b) => a.date - b.date);
}
