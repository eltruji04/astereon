/**
 * Satellites: positions and visible passes of the ISS, Tiangong
 * and Hubble over the FING, from the orbital elements CelesTrak published on
 * 2026-12-10 (tests/fixtures/celestrak-gp-2026-12-10.json).
 * - Positions: against NASA/JPL Horizons (tests/fixtures/horizons-satellites.json,
 *   from scripts/reference/fetch_horizons_satellites.py).
 * - Visible passes: against Heavens-Above (tests/fixtures/heavens-above-passes.json,
 *   copied by hand from its pass tables).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import {
  MAX_ELEMENTS_AGE_DAYS,
  elementsAgeDays,
  findPasses,
  satellitePosition,
  satelliteRecord,
  satelliteTrack,
} from "../../src/astro/satellites.js";

const fixture = (name) => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf-8"));
const elements = fixture("celestrak-gp-2026-12-10.json");
const horizons = fixture("horizons-satellites.json");
const heavensAbove = fixture("heavens-above-passes.json");

const records = Object.fromEntries(elements.satellites.map((s) => [s.id, satelliteRecord(s.omm)]));

/** Angle between two directions in the sky, in degrees. */
function separationDeg(a, b) {
  const rad = Math.PI / 180;
  const cos =
    Math.sin(a.altDeg * rad) * Math.sin(b.altDeg * rad) +
    Math.cos(a.altDeg * rad) * Math.cos(b.altDeg * rad) * Math.cos((a.azDeg - b.azDeg) * rad);
  return Math.acos(Math.min(1, cos)) / rad;
}

describe("satellite positions against JPL Horizons", () => {
  const byId = Map.groupBy(horizons.positions, (p) => p.id);
  const at = (id, utc, shiftS = 0) =>
    satellitePosition(records[id], new Date(new Date(utc).getTime() + shiftS * 1000), FING, { refraction: false });

  it.each(byId.get("iss").map((p) => [p.utc, p]))("ISS at %s: within 0.1° and 2 km", (utc, expected) => {
    // Elements less than a day old, in Horizons and here
    const p = at("iss", utc);
    expect(separationDeg(p, expected)).toBeLessThan(0.1);
    expect(Math.abs(p.rangeKm - expected.rangeKm)).toBeLessThan(2);
  });

  // Days after the elements were made, Horizons (which may use other
  // elements and its own software) and SGP4 drift apart along the orbit:
  // the satellite passes over the same points, a little earlier or later.
  // Tiangong (5 days later) differs by 0.6 s and Hubble (8 days) by 1 s,
  // which at those distances is up to 0.4°. With that time shift taken
  // out, both paths agree to 0.02°.
  it.each(["iss", "tiangong", "hubble"])("%s: the same path, at most 1.5 s apart", (id) => {
    const rows = byId.get(id);
    const totalSeparation = (shiftS) => rows.reduce((sum, row) => sum + separationDeg(at(id, row.utc, shiftS), row), 0);
    let bestShiftS = 0;
    for (let shiftS = -3; shiftS <= 3; shiftS += 0.05) {
      if (totalSeparation(shiftS) < totalSeparation(bestShiftS)) bestShiftS = shiftS;
    }
    expect(Math.abs(bestShiftS)).toBeLessThanOrEqual(1.5);
    for (const row of rows) {
      expect(separationDeg(at(id, row.utc, bestShiftS), row)).toBeLessThan(0.02);
    }
  });
});

describe("visible passes against Heavens-Above", () => {
  const [from] = heavensAbove.meta.searchWindowUtc;
  const byId = Map.groupBy(heavensAbove.passes, (pass) => pass.id);

  it.each([...byId.keys()])("%s: the same passes, within 3 s", (id) => {
    const expected = byId.get(id);
    const passes = findPasses(records[id], new Date(from), FING, { days: 10, maxPasses: 20 });
    expect(passes.length).toBe(expected.length);
    passes.forEach((pass, i) => {
      const want = expected[i];
      const { start, highest, end } = pass.visible;
      expect(Math.abs(start.date - new Date(want.start))).toBeLessThanOrEqual(3000);
      expect(Math.abs(highest.date - new Date(want.highest))).toBeLessThanOrEqual(3000);
      expect(Math.abs(end.date - new Date(want.end))).toBeLessThanOrEqual(3000);
      // Heavens-Above rounds altitudes to whole degrees
      expect(Math.abs(highest.altDeg - want.highestAltDeg)).toBeLessThanOrEqual(1);
      expect(Math.abs(start.altDeg - want.startAltDeg)).toBeLessThanOrEqual(1);
      expect(Math.abs(end.altDeg - want.endAltDeg)).toBeLessThanOrEqual(1);
    });
  });

  it("finds every pass above the horizon when asked for all of them", () => {
    const all = findPasses(records.iss, new Date(from), FING, { days: 2, maxPasses: 50, onlyVisible: false });
    // The ISS goes around the Earth about 15.5 times a day; from 35° south
    // it comes over the horizon on roughly a third of them
    expect(all.length).toBeGreaterThan(6);
    for (const pass of all) {
      expect(pass.rise.date < pass.highest.date && pass.highest.date < pass.set.date).toBe(true);
      expect(Math.abs(pass.rise.altDeg)).toBeLessThan(0.1);
      expect(Math.abs(pass.set.altDeg)).toBeLessThan(0.1);
      // An ISS pass lasts at most about 11 minutes
      expect(pass.set.date - pass.rise.date).toBeLessThan(12 * 60_000);
    }
  });

  it("starts a pass already under way from its beginning", () => {
    const middle = new Date("2026-12-11T04:24:30Z"); // during the first ISS pass
    const [first] = findPasses(records.iss, middle, FING, { onlyVisible: false, maxPasses: 1 });
    expect(first.rise.date < middle && middle < first.set.date).toBe(true);
  });
});

describe("satellite details", () => {
  it("knows height, speed and shadow", () => {
    // 2026-12-11 04:23 UTC: the ISS is low in the south, still in sunlight;
    // at 04:26 it is in the Earth's shadow (Heavens-Above: it disappears at 04:24:01)
    const lit = satellitePosition(records.iss, new Date("2026-12-11T04:23:00Z"), FING, { shadow: true });
    const dark = satellitePosition(records.iss, new Date("2026-12-11T04:26:00Z"), FING, { shadow: true });
    expect(lit.shadow).toBe(0);
    expect(dark.shadow).toBe(1);
    // Heavens-Above: orbit 412 x 422 km, about 7.66 km/s. Measured from the
    // ground below it, the height is larger far from the equator, where the
    // flattened Earth's surface is closer to its center (about 10 km at 40°)
    expect(lit.heightKm).toBeGreaterThan(410);
    expect(lit.heightKm).toBeLessThan(445);
    expect(lit.speedKmS).toBeCloseTo(7.66, 1);
  });

  it("adds refraction like for the stars", () => {
    const date = new Date("2026-12-11T04:22:00Z");
    const geometric = satellitePosition(records.iss, date, FING, { refraction: false });
    const seen = satellitePosition(records.iss, date, FING);
    // At about 5° up, the air lifts things by about 0.16°
    expect(seen.altDeg - geometric.altDeg).toBeGreaterThan(0.1);
    expect(seen.altDeg - geometric.altDeg).toBeLessThan(0.2);
  });

  it("draws a trail around the moment", () => {
    const track = satelliteTrack(records.iss, new Date("2026-12-11T04:24:00Z"), FING, {
      beforeS: 30,
      afterS: 30,
      stepS: 10,
    });
    expect(track).toHaveLength(7);
    expect(track[3].date.toISOString()).toBe("2026-12-11T04:24:00.000Z");
  });

  it("tells how old the elements are", () => {
    const age = elementsAgeDays(records.iss, new Date("2026-12-11T13:12:38Z"));
    expect(age).toBeCloseTo(1, 3);
    expect(MAX_ELEMENTS_AGE_DAYS).toBe(30);
  });
});
