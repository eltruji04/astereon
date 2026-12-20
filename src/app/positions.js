/**
 * Where each object is on the sky at a moment, whatever its kind: a star, a
 * deep-sky object, a constellation (its center), a satellite, the Sun, the
 * Moon or a planet, or a bare point on the sky.
 */
import { createSkyContext, starToHorizontal } from "../astro/coordinates.js";
import { satellitePosition } from "../astro/satellites.js";
import { bodyPosition, solarSystemPositions, toObserver } from "../astro/solarSystem.js";

/** The Sun, Moon and planets move slowly: while drawing, positions up to 30 s old are good enough. */
const BODIES_MAX_AGE_MS = 30_000;

/**
 * @param {object} place the observing place (its fields change with the GPS)
 * @param {object} data the loaded catalogs (starsById, deepSkyById, constellations, satellitesById)
 */
export function createPositions(place, data) {
  let bodies = [];
  let bodiesTime = Number.NEGATIVE_INFINITY;

  /** The Sun, Moon and planets, computed again at most every 30 s (dragging draws many frames). */
  function bodiesAt(date) {
    if (Math.abs(date - bodiesTime) > BODIES_MAX_AGE_MS) {
      bodies = solarSystemPositions(date, place);
      bodiesTime = date.getTime();
    }
    return bodies;
  }

  /**
   * Where an object is at a moment: {altDeg, azDeg} and, for the Sun, Moon
   * and planets, their other facts. A search entry brings its own star,
   * object or constellation; a bare {kind, id} is found by its id. With
   * `exact`, the Sun, Moon and planets are computed for that very moment
   * instead of taken from the positions kept for drawing.
   */
  function positionOf({ kind, id, star, constellation, object, altDeg, azDeg }, date, { exact = false } = {}) {
    if (kind === "point") return { altDeg, azDeg };
    if (kind === "star") return starToHorizontal(star ?? data.starsById.get(id), createSkyContext(date, place));
    if (kind === "deepsky") return starToHorizontal(object ?? data.deepSkyById.get(id), createSkyContext(date, place));
    if (kind === "constellation") {
      const [raHours, decDeg] = (constellation ?? data.constellations.find((c) => c.id === id)).center;
      return starToHorizontal({ raHours, decDeg }, createSkyContext(date, place));
    }
    if (kind === "satellite") {
      // SGP4 can fail (very old orbit data): then it counts as below the horizon
      return satellitePosition(data.satellitesById.get(id).record, date, place) ?? { altDeg: -90, azDeg: 0 };
    }
    // Jupiter's moons are less than 0.2° from it: where Jupiter is
    if (kind === "moon") id = "Jupiter";
    if (exact) return bodyPosition(id, date, toObserver(place));
    return bodiesAt(date).find((body) => body.id === id);
  }

  return {
    bodiesAt,
    positionOf,
    /** Forgets the kept positions: after the place changes. */
    forget() {
      bodiesTime = Number.NEGATIVE_INFINITY;
    },
  };
}
