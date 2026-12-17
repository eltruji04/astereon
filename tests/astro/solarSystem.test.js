/**
 * Sun, Moon and planets vs NASA/JPL Horizons.
 * Reference data: tests/fixtures/horizons-positions.json,
 * downloaded by scripts/reference/fetch_horizons.py.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEG_TO_RAD, RAD_TO_DEG } from "../../src/astro/angles.js";
import { FING } from "../../src/astro/location.js";
import {
  BODY_IDS,
  bodyPosition,
  solarSystemPositions,
  toObserver,
} from "../../src/astro/solarSystem.js";

const horizons = JSON.parse(
  readFileSync(new URL("../fixtures/horizons-positions.json", import.meta.url), "utf-8"),
);
const observer = toObserver(FING);

/** Accuracy goal from the project doc. */
const MAX_ERROR_DEG = 0.1;

/** Angle on the sky between two alt/az positions. */
function separationDeg(a, b) {
  const alt1 = a.altDeg * DEG_TO_RAD;
  const alt2 = b.altDeg * DEG_TO_RAD;
  const cosSep =
    Math.sin(alt1) * Math.sin(alt2) +
    Math.cos(alt1) * Math.cos(alt2) * Math.cos((a.azDeg - b.azDeg) * DEG_TO_RAD);
  return Math.acos(Math.min(1, cosSep)) * RAD_TO_DEG;
}

describe("Sun, Moon and planets vs JPL Horizons", () => {
  it.each(horizons.positions)("$body at $utc", ({ body, utc, altDeg, azDeg }) => {
    // Horizons data has no refraction ("airless"), so compare without it
    const ours = bodyPosition(body, new Date(utc), observer, { refraction: false });
    expect(separationDeg(ours, { altDeg, azDeg })).toBeLessThan(MAX_ERROR_DEG);
  });
});

describe("solarSystemPositions", () => {
  const positions = solarSystemPositions(new Date("2026-12-11T01:30:00Z"), FING);
  const byId = Object.fromEntries(positions.map((p) => [p.id, p]));

  it("returns every body", () => {
    expect(positions.map((p) => p.id)).toEqual(BODY_IDS);
  });

  it("has the Sun below the horizon at night and the Sun as the brightest", () => {
    expect(byId.Sun.altDeg).toBeLessThan(0);
    for (const p of positions) expect(byId.Sun.mag).toBeLessThanOrEqual(p.mag);
  });

  it("has a thin Moon on 2026-12-10, right after new Moon", () => {
    expect(byId.Moon.phaseFraction).toBeLessThan(0.1);
  });

  // Lit fraction of the Moon checked with JPL Horizons (quantity 10,
  // "illuminated fraction"), as seen from the FING. Astronomy Engine gives
  // the value seen from the Earth's center, so allow 1 percentage point.
  it.each([
    ["2026-03-03T11:33:00Z", 0.9999, "full Moon, total lunar eclipse"],
    ["2026-08-12T17:46:00Z", 0.0002, "new Moon, total solar eclipse"],
    ["2026-08-20T21:00:00Z", 0.5753, "waxing, just past first quarter"],
    ["2026-12-11T01:30:00Z", 0.0354, "thin Moon right after new Moon"],
  ])("lights %s at %f (%s)", (utc, expected) => {
    const moon = bodyPosition("Moon", new Date(utc), observer);
    expect(Math.abs(moon.phaseFraction - expected)).toBeLessThan(0.01);
  });

  it("raises bodies near the horizon a bit when refraction is on", () => {
    const date = new Date("2026-12-11T01:30:00Z");
    const withAir = bodyPosition("Saturn", date, observer);
    const withoutAir = bodyPosition("Saturn", date, observer, { refraction: false });
    expect(withAir.altDeg).toBeGreaterThan(withoutAir.altDeg);
    expect(withAir.azDeg).toBeCloseTo(withoutAir.azDeg, 6);
  });
});
