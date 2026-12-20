import { readFileSync } from "node:fs";
import { C_AUDAY, GeoVector } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import { RADIUS_KM, bodyOrientation } from "../../src/astro/bodyOrientation.js";
import { MOON_IDS, jupiterMoons } from "../../src/astro/jupiterMoons.js";

const horizons = JSON.parse(readFileSync(new URL("../fixtures/horizons-jupiter-moons.json", import.meta.url), "utf8"));

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => a.map((v) => v / Math.hypot(...a));
const KM_PER_AU = 149597870.7;
// Horizons gives TDB; TDB − UTC = 69.184 s in 2026 and 2027 (37 leap seconds + 32.184 s)
const TDB_MINUS_UTC_MS = 69184;

// The app's moon as Horizons writes it: X towards the east (RA × cos Dec) and
// Y towards the north, in arcseconds. Horizons uses the ICRF axes here (its
// X and Y agree with J2000's north to 0.15°, not with the north of date).
const skyOffset = (moon) => ({ x: moon.eastArcsec, y: moon.northArcsec });

describe("jupiterMoons against JPL Horizons", () => {
  for (const row of horizons.moments) {
    it(`${row.moon} on ${row.utc}`, () => {
      const date = new Date(row.utc);
      const orientation = bodyOrientation("Jupiter", date);
      const moon = jupiterMoons(date, orientation).find((m) => m.id === row.moon);
      const offset = skyOffset(moon);
      // Less than 2″ off (Jupiter's radius is 16″ to 23″)
      expect(Math.hypot(offset.x - row.xArcsec, offset.y - row.yArcsec)).toBeLessThan(2);
      expect(Math.abs(moon.sepArcsec - Math.hypot(row.xArcsec, row.yArcsec))).toBeLessThan(1.5);
      // No phase effect in the app: up to ~0.5 mag brighter than Horizons far from opposition
      expect(moon.mag - row.mag).toBeLessThan(0.1);
      expect(moon.mag - row.mag).toBeGreaterThan(-0.6);
    });
  }

  it("knows when Io is behind Jupiter or in front of it (every 10 min for two days)", () => {
    let behind = 0;
    let inFront = 0;
    for (const row of horizons.ioSeries) {
      const date = new Date(row.utc);
      const orientation = bodyOrientation("Jupiter", date);
      const io = jupiterMoons(date, orientation)[0];
      // Over the disk according to Horizons' offset, on the flattened outline
      const offset = skyOffset(io);
      const scale = Math.hypot(row.xArcsec, row.yArcsec) / Math.hypot(offset.x, offset.y);
      const edge = Math.hypot(io.x, io.y / orientation.outlineRatio) * scale;
      if (Math.abs(edge - 1) < 0.05) continue; // right on the edge: either answer is fine
      const over = edge < 1;
      expect(io.behind).toBe(over && row.deltaAu > row.jupiterDeltaAu);
      expect(io.inFront).toBe(over && row.deltaAu < row.jupiterDeltaAu);
      if (io.behind) behind++;
      if (io.inFront) inFront++;
    }
    // In those two days Io passes once behind and once in front
    expect(behind).toBeGreaterThan(5);
    expect(inFront).toBeGreaterThan(5);
  });

  it("knows when Io is in Jupiter's shadow (every 10 min for two days)", () => {
    const radiusAu = RADIUS_KM.Jupiter.equatorial / KM_PER_AU;
    let dark = 0;
    for (const row of horizons.ioShadow) {
      // The moment the light left Io; the app is asked for when it arrives
      const emitted = (row.jd - 2440587.5) * 86400000 - TDB_MINUS_UTC_MS;
      const distAu = Math.hypot(...Object.values(GeoVector("Jupiter", new Date(emitted), true)).slice(0, 3));
      const date = new Date(emitted + (distAu / C_AUDAY) * 86400000);

      const antiSun = unit(row.sun.map((v) => -v));
      const along = dot(row.io, antiSun);
      const across = Math.hypot(...row.io.map((v, i) => v - along * antiSun[i]));
      // Io's orbit is in Jupiter's equator: the flattening does not matter here
      if (Math.abs(across / radiusAu - 1) < 0.03) continue;
      const expected = along > 0 && across < radiusAu;
      expect(jupiterMoons(date)[0].inShadow).toBe(expected);
      if (expected) dark++;
    }
    expect(dark).toBeGreaterThan(5);
  });
});

describe("jupiterMoons", () => {
  it("returns the four moons in order of distance from Jupiter", () => {
    const moons = jupiterMoons(new Date("2026-12-20T03:00:00Z"));
    expect(moons.map((m) => m.id)).toEqual(MOON_IDS);
    // Callisto's orbit is 26.3 Jupiter radii wide; Io's, 5.9
    for (const moon of moons) expect(Math.hypot(moon.x, moon.y, moon.z)).toBeLessThan(27);
    expect(Math.hypot(moons[0].x, moons[0].y, moons[0].z)).toBeCloseTo(5.9, 0);
  });
});
