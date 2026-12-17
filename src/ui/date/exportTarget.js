/**
 * The sky of a special date: which part of the sky goes in the
 * picture, "the most important one of that moment". Pure, tested in
 * tests/ui/date/exportTarget.test.js.
 *
 * In this order:
 * 1. An eclipse happening at that moment, with the Sun or the Moon up.
 * 2. The Moon, if it is up (at least 5° high) and not almost new; with a
 *    bright planet less than 25° away, the view is centered between the two.
 * 3. The brightest planet at least 10° high (Uranus and Neptune do not
 *    count: they need binoculars); with another within 25°, between the two.
 * 4. A well-known constellation at least 25° high, in FAMOUS order.
 * 5. Otherwise, toward the south (the side of the sky that turns around
 *    the south celestial pole, seen from Montevideo) at 45°.
 *
 * Above the horizon only: by day the Sun is never chosen (except during
 * an eclipse), so a picture is never centered on it.
 */

import { DEG_TO_RAD, RAD_TO_DEG } from "../../astro/angles.js";

/** Constellations people know, best first (IAU abbreviations). */
export const FAMOUS = [
  "Cru",
  "Ori",
  "Sco",
  "Cen",
  "UMa",
  "Leo",
  "Sgr",
  "Tau",
  "Cyg",
  "CMa",
  "Gem",
  "Car",
  "Lyr",
  "Aql",
  "Peg",
  "Cas",
];

const MOON_MIN_ALT_DEG = 5;
const MOON_MIN_PHASE = 0.03;
const PLANET_MIN_ALT_DEG = 10;
const CONSTELLATION_MIN_ALT_DEG = 25;
const PAIR_MAX_DEG = 25;
const PLANETS = ["Mercury", "Venus", "Mars", "Jupiter", "Saturn"];

/** Angle between two directions in the sky, in degrees. */
export function separationDeg(a, b) {
  const cos =
    Math.sin(a.altDeg * DEG_TO_RAD) * Math.sin(b.altDeg * DEG_TO_RAD) +
    Math.cos(a.altDeg * DEG_TO_RAD) * Math.cos(b.altDeg * DEG_TO_RAD) * Math.cos((a.azDeg - b.azDeg) * DEG_TO_RAD);
  return Math.acos(Math.min(1, Math.max(-1, cos))) * RAD_TO_DEG;
}

/** The direction halfway between two others (along the great circle that joins them). */
export function midpoint(a, b) {
  const vector = ({ altDeg, azDeg }) => [
    Math.cos(altDeg * DEG_TO_RAD) * Math.cos(azDeg * DEG_TO_RAD),
    Math.cos(altDeg * DEG_TO_RAD) * Math.sin(azDeg * DEG_TO_RAD),
    Math.sin(altDeg * DEG_TO_RAD),
  ];
  const [x, y, z] = vector(a).map((value, i) => value + vector(b)[i]);
  const azDeg = (Math.atan2(y, x) * RAD_TO_DEG + 360) % 360;
  return { altDeg: Math.atan2(z, Math.hypot(x, y)) * RAD_TO_DEG, azDeg };
}

/**
 * @param {object} scene
 * @param {Date} scene.date
 * @param {Array<{id: string, altDeg: number, azDeg: number, mag: number, phaseFraction?: number}>} scene.bodies
 * @param {Array<object>} [scene.events] that day's events (dateSky.js); eclipses have begin and end
 * @param {Array<{id: string, altDeg: number, azDeg: number}>} [scene.constellations] their centers now
 * @returns {{altDeg: number, azDeg: number, reason: string, ids: string[]}}
 *   reason: "eclipse", "moon", "planet", "constellation" or "south"; ids: what is in the middle
 */
export function importantTarget({ date, bodies, events = [], constellations = [] }) {
  const body = (id) => bodies.find((b) => b.id === id);
  const up = (b, minAltDeg) => b && b.altDeg >= minAltDeg;

  const eclipse = events.find(
    (e) => (e.type === "solarEclipse" || e.type === "lunarEclipse") && date >= e.begin && date <= e.end,
  );
  if (eclipse) {
    const id = eclipse.type === "solarEclipse" ? "Sun" : "Moon";
    if (up(body(id), 0)) return at(body(id), "eclipse", [id]);
  }

  const planets = PLANETS.map(body)
    .filter((p) => up(p, PLANET_MIN_ALT_DEG))
    .sort((a, b) => a.mag - b.mag);
  const withNeighbor = (main, reason) => {
    const neighbor = planets.find((p) => p !== main && separationDeg(p, main) <= PAIR_MAX_DEG);
    if (!neighbor) return at(main, reason, [main.id]);
    return { ...midpoint(main, neighbor), reason, ids: [main.id, neighbor.id] };
  };

  const moon = body("Moon");
  if (up(moon, MOON_MIN_ALT_DEG) && (moon.phaseFraction ?? 1) >= MOON_MIN_PHASE) return withNeighbor(moon, "moon");
  if (planets.length > 0) return withNeighbor(planets[0], "planet");

  for (const id of FAMOUS) {
    const center = constellations.find((c) => c.id === id);
    if (up(center, CONSTELLATION_MIN_ALT_DEG)) return at(center, "constellation", [id]);
  }
  return { altDeg: 45, azDeg: 180, reason: "south", ids: [] };
}

const at = ({ altDeg, azDeg }, reason, ids) => ({ altDeg, azDeg, reason, ids });
