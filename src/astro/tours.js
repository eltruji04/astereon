/**
 * Guided tours (step 46, design "A", chosen by Santiago): which objects each
 * tour visits, seen from a place at a moment. Only calculations: the texts
 * are in src/ui/tours/tourText.js and the card in src/ui/tours/tourCard.js.
 *
 * - "season": the best of this time of the year from this place. A fixed
 *   list of highlights (every object with a card: deep-sky objects, the
 *   brightest stars and the planets), in order of interest; the first ones
 *   at least 20° high at the tour's moment, with room for every kind
 *   (2 planets, 3 deep-sky objects, 3 stars), up to 8 stops.
 * - Themes, with what can be seen at that moment: the planets (and the
 *   Moon), the brightest stars, the nearest stars, nebulae, clusters and
 *   galaxies, the colors of the stars (from the hottest to the coolest),
 *   and finding the south (with the Southern Cross) or the north (with
 *   the Big Dipper and Polaris).
 *
 * Stops that are not in a meaningful order (the season, the planets, the
 * deep sky) go around the sky in one sweep: by azimuth, starting after the
 * widest empty gap, so the view never turns back.
 *
 * The moment: the time shown, if the sky is dark enough (Sun 12° or more
 * below the horizon). By day or in twilight, the coming night an hour
 * after full darkness (rounded to 10 minutes); the tour then moves the
 * sky to that time.
 */

import { createSkyContext, starToHorizontal } from "./coordinates.js";
import { nearestCulmination, nightAround } from "./events.js";
import { FAINT_PLANET_IDS, bodyPosition, solarSystemPositions, toObserver } from "./solarSystem.js";
import { lightYears, temperatureK } from "./stellar.js";
import { toVector } from "./sphere.js";

/** The sky is dark enough for a tour with the Sun this far below the horizon. */
export const TOUR_DARK_SUN_ALT_DEG = -12;

/** The tours, in the order of the list. */
export const TOUR_IDS = ["season", "planets", "brightest", "nearest", "deepsky", "colors", "pole"];

/** How high an object must be to be a stop. */
export const MIN_ALT_DEG = { season: 20, planets: 5, brightest: 10, nearest: 10, deepsky: 15, colors: 10 };

/** Most stops per tour. */
export const MAX_STOPS = { season: 8, planets: 9, brightest: 8, nearest: 6, deepsky: 12, colors: 6 };

/** The season's tour leaves room for every kind first. */
export const SEASON_QUOTAS = { body: 2, deepsky: 3, star: 3 };

/** Two stops closer than this would look like one (Rigil Kentaurus and Toliman). */
export const SAME_SPOT_DEG = 0.5;

/** The colors tour: stars at least this bright (the color shows to the naked eye). */
export const COLOR_MAX_MAG = 1.6;

/** The way to the pole needs it this far from the equator. */
export const POLE_MIN_ABS_LAT_DEG = 20;

/** The pointer constellation must be at least this high. */
export const POLE_MIN_ALT_DEG = 5;

/**
 * Highlights for the season's tour, most interesting first. Each one has a
 * card (public/data/cards.json): its text says why it is worth a look.
 */
export const SEASON_HIGHLIGHTS = [
  { kind: "body", id: "Jupiter" },
  { kind: "body", id: "Saturn" },
  { kind: "body", id: "Venus" },
  { kind: "body", id: "Mars" },
  { kind: "deepsky", id: "lmc" },
  { kind: "deepsky", id: "orion-nebula" },
  { kind: "deepsky", id: "pleiades" },
  { kind: "deepsky", id: "omega-centauri" },
  { kind: "deepsky", id: "carina-nebula" },
  { kind: "deepsky", id: "47-tucanae" },
  { kind: "deepsky", id: "jewel-box" },
  { kind: "deepsky", id: "andromeda-galaxy" },
  { kind: "deepsky", id: "smc" },
  { kind: "deepsky", id: "lagoon-nebula" },
  { kind: "deepsky", id: "ptolemy-cluster" },
  { kind: "deepsky", id: "southern-pleiades" },
  { kind: "star", id: "sirius" },
  { kind: "star", id: "canopus" },
  { kind: "star", id: "rigil-kentaurus" },
  { kind: "star", id: "betelgeuse" },
  { kind: "star", id: "antares" },
  { kind: "star", id: "acrux" },
  { kind: "star", id: "arcturus" },
  { kind: "star", id: "vega" },
  { kind: "star", id: "rigel" },
  { kind: "star", id: "aldebaran" },
  { kind: "star", id: "achernar" },
  { kind: "star", id: "capella" },
  { kind: "star", id: "procyon" },
  { kind: "star", id: "spica" },
  { kind: "star", id: "fomalhaut" },
  { kind: "star", id: "altair" },
  { kind: "star", id: "pollux" },
  { kind: "star", id: "regulus" },
  { kind: "star", id: "deneb" },
  { kind: "star", id: "hadar" },
  { kind: "star", id: "mimosa" },
];

const PLANET_IDS = ["Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
const TEN_MIN_MS = 10 * 60_000;
const HOUR_MS = 3_600_000;

/**
 * When a tour shows the sky: now if it is dark enough, otherwise the coming
 * night, an hour after full darkness (rounded to 10 minutes).
 *
 * @param {Date} date the time shown
 * @param {{latDeg: number, lonDeg: number}} location
 * @returns {{date: Date, moved: boolean}} moved: it is not the time shown
 */
export function tourMoment(date, location) {
  const sunAltDeg = bodyPosition("Sun", date, toObserver(location)).altDeg;
  if (sunAltDeg <= TOUR_DARK_SUN_ALT_DEG) return { date, moved: false };
  let night = nightAround(date, location);
  // Morning twilight: the night that is ending is no use, take the next one
  const middle = (+night.sunset + +night.sunrise) / 2;
  if (+date > middle) night = nightAround(new Date(+night.sunrise + 60_000), location);
  const middleOfNight = (+night.sunset + +night.sunrise) / 2;
  const start = night.darkFrom ? Math.min(+night.darkFrom + HOUR_MS, middleOfNight) : middleOfNight;
  return { date: new Date(Math.round(start / TEN_MIN_MS) * TEN_MIN_MS), moved: true };
}

/**
 * Orders stops around the sky in one sweep: by azimuth, starting right
 * after the widest gap between two of them.
 *
 * @template {{azDeg: number}} T
 * @param {T[]} stops
 * @returns {T[]}
 */
export function sweepOrder(stops) {
  if (stops.length < 3) return [...stops].sort((a, b) => a.azDeg - b.azDeg);
  const sorted = [...stops].sort((a, b) => a.azDeg - b.azDeg);
  let widest = -1;
  let start = 0;
  sorted.forEach((stop, i) => {
    const next = sorted[(i + 1) % sorted.length];
    const gap = (next.azDeg - stop.azDeg + 360) % 360;
    if (gap > widest) {
      widest = gap;
      start = (i + 1) % sorted.length;
    }
  });
  return [...sorted.slice(start), ...sorted.slice(0, start)];
}

/** Angle between two directions in the sky, in degrees. */
function separationDeg(a, b) {
  const [u, v] = [toVector(a), toVector(b)];
  const cos = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
}

/** Leaves out a stop that falls on the same spot as an earlier one. */
function apart(stops) {
  const kept = [];
  for (const stop of stops) {
    if (!kept.some((other) => separationDeg(other, stop) < SAME_SPOT_DEG)) kept.push(stop);
  }
  return kept;
}

/** Up to `count` items spread evenly along a list (the first and the last included). */
export function spread(list, count) {
  if (list.length <= count) return list;
  return Array.from({ length: count }, (_, i) => list[Math.round((i * (list.length - 1)) / (count - 1))]);
}

/**
 * Every tour at a moment.
 *
 * @param {object} sources
 * @param {Date} sources.date the tour's moment (tourMoment)
 * @param {{latDeg: number, lonDeg: number}} sources.location
 * @param {Array} sources.stars from stars.json
 * @param {Array} sources.deepSky from deepsky.json
 * @param {Array} sources.constellations from constellations.json
 * @returns {Array<{id: string, stops: Array<{target: object, altDeg: number, azDeg: number}>}>}
 *   target: {kind, id} (a star, body, deep-sky object or constellation), or
 *   {kind: "point", id, altDeg, azDeg} for a place in the sky with nothing
 *   in it (the celestial pole, the south on the horizon). Stars carry their
 *   catalog entry (`star`) and their rank in their tour (`rank`, from 1).
 */
export function buildTours({ date, location, stars, deepSky, constellations }) {
  const sky = createSkyContext(date, location);
  const bodies = new Map(solarSystemPositions(date, location).map((body) => [body.id, body]));
  const starsById = new Map(stars.map((star) => [star.id, star]));
  const deepSkyById = new Map(deepSky.map((object) => [object.id, object]));

  const at = (target, position, extra = {}) => ({ target, altDeg: position.altDeg, azDeg: position.azDeg, ...extra });
  const starStop = (star) => at({ kind: "star", id: star.id }, starToHorizontal(star, sky), { star });
  const high = (minAltDeg) => (stop) => stop.altDeg >= minAltDeg;

  // The positions of everything a highlight can be
  const positionOf = ({ kind, id }) => {
    if (kind === "body") return bodies.get(id);
    const fixed = kind === "star" ? starsById.get(id) : deepSkyById.get(id);
    return fixed ? starToHorizontal(fixed, sky) : null;
  };

  // The season: the first highlights high enough, with room for every kind
  const candidates = SEASON_HIGHLIGHTS.map((target) => {
    const position = positionOf(target);
    return position ? at(target, position, target.kind === "star" ? { star: starsById.get(target.id) } : {}) : null;
  }).filter((stop) => stop && stop.altDeg >= MIN_ALT_DEG.season);
  const season = [];
  for (const [kind, quota] of Object.entries(SEASON_QUOTAS)) {
    season.push(...candidates.filter((stop) => stop.target.kind === kind).slice(0, quota));
  }
  for (const stop of candidates) {
    if (season.length >= MAX_STOPS.season) break;
    if (!season.includes(stop)) season.push(stop);
  }

  // The planets and the Moon
  const planets = PLANET_IDS.map((id) => at({ kind: "body", id }, bodies.get(id), { faint: FAINT_PLANET_IDS.includes(id) })).filter(
    high(MIN_ALT_DEG.planets),
  );

  // Stars: the brightest with a name, the nearest, and the colors
  const named = stars.filter((star) => star.name);
  const brightest = apart(
    named
      .map(starStop)
      .filter(high(MIN_ALT_DEG.brightest))
      .sort((a, b) => a.star.mag - b.star.mag),
  ).slice(0, MAX_STOPS.brightest);
  const nearest = apart(
    stars
      .filter((star) => lightYears(star.distPc) !== null)
      .map(starStop)
      .filter(high(MIN_ALT_DEG.nearest))
      .sort((a, b) => a.star.distPc - b.star.distPc),
  ).slice(0, MAX_STOPS.nearest);
  const colored = apart(
    named
      .filter((star) => star.mag <= COLOR_MAX_MAG && temperatureK(star) !== null)
      .map(starStop)
      .filter(high(MIN_ALT_DEG.colors))
      .sort((a, b) => temperatureK(b.star) - temperatureK(a.star)),
  );

  // Galaxies, clusters and nebulae
  const deep = deepSky
    .map((object) => at({ kind: "deepsky", id: object.id }, starToHorizontal(object, sky)))
    .filter(high(MIN_ALT_DEG.deepsky));

  const rank = (stops) => stops.map((stop, i) => ({ ...stop, rank: i + 1 }));
  return [
    { id: "season", stops: sweepOrder(season) },
    { id: "planets", stops: sweepOrder(planets) },
    { id: "brightest", stops: rank(brightest) },
    { id: "nearest", stops: rank(nearest) },
    { id: "deepsky", stops: sweepOrder(deep).slice(0, MAX_STOPS.deepsky) },
    { id: "colors", stops: rank(spread(colored, MAX_STOPS.colors)) },
    { id: "pole", stops: poleStops(location, sky, starsById, constellations) },
  ];
}

/**
 * Finding the south (with the Southern Cross, its Pointers and the south
 * celestial pole) or the north (with the Big Dipper, its Pointers and
 * Polaris). None near the equator, where the pole is too low, or if the
 * constellation that shows the way is too low.
 *
 * @returns {Array} stops, with `hemisphere` ("south" or "north")
 */
function poleStops(location, sky, starsById, constellations) {
  if (Math.abs(location.latDeg) < POLE_MIN_ABS_LAT_DEG) return [];
  const south = location.latDeg < 0;
  const hemisphere = south ? "south" : "north";
  const constellation = constellations.find((c) => c.id === (south ? "Cru" : "UMa"));
  if (!constellation) return [];
  const [raHours, decDeg] = constellation.center;
  const center = starToHorizontal({ raHours, decDeg }, sky);
  if (center.altDeg < POLE_MIN_ALT_DEG) return [];

  const star = (id) => {
    const found = starsById.get(id);
    const position = starToHorizontal(found, sky);
    return { target: { kind: "star", id }, altDeg: position.altDeg, azDeg: position.azDeg, star: found };
  };
  const point = (id, altDeg, azDeg) => ({ target: { kind: "point", id, altDeg, azDeg }, altDeg, azDeg });
  const poleAltDeg = Math.abs(location.latDeg);
  const towardDeg = south ? 180 : 0;
  const stops = [
    { target: { kind: "constellation", id: constellation.id }, altDeg: center.altDeg, azDeg: center.azDeg },
    star(south ? "rigil-kentaurus" : "dubhe"),
    // In the north, Polaris marks the pole (less than 1° from it)
    south ? point("pole", poleAltDeg, towardDeg) : star("polaris"),
    point("horizon", 0, towardDeg),
  ];
  return stops.map((stop, i) => ({ ...stop, hemisphere, step: i }));
}

/**
 * When an object is highest during the night of a moment.
 *
 * @param {{kind: "star", raHours: number, decDeg: number} | {kind: "body", id: string}} target
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} location
 * @returns {{when: "at", date: Date, altDeg: number, past: boolean} | {when: "falling"} | {when: "rising"}}
 *   at: it culminates during the night (past: before `date`); falling: it
 *   was highest before sunset; rising: it will be highest after sunrise
 */
export function highestTonight(target, date, location) {
  const culmination = nearestCulmination(target, date, location);
  const { sunset, sunrise } = nightAround(date, location);
  if (culmination.date >= sunset && culmination.date <= sunrise) {
    return { when: "at", date: culmination.date, altDeg: culmination.altDeg, past: culmination.date < date };
  }
  return { when: culmination.date < sunset ? "falling" : "rising" };
}
