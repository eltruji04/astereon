/**
 * Step 35: the sky from places far from Montevideo (the GPS), checked
 * against JPL Horizons (tests/fixtures/horizons-places.json, from
 * scripts/reference/fetch_horizons_places.py): Madrid, Sydney and Reykjavik, close to
 * the 65° limit. Also the plain distance and rounding helpers.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nearestCulmination, nextRiseSet, nightAround, nightsBetween } from "../../src/astro/events.js";
import {
  FING,
  MAX_ABS_LAT_DEG,
  MONTEVIDEO_RADIUS_KM,
  distanceKm,
  roundCoordDeg,
} from "../../src/astro/location.js";
import { skyEvents } from "../../src/astro/skyEvents.js";
import { bodyPosition, toObserver } from "../../src/astro/solarSystem.js";
import { tonightSky } from "../../src/astro/tonightSky.js";

const horizons = JSON.parse(readFileSync(new URL("../fixtures/horizons-places.json", import.meta.url), "utf-8"));
const PLACES = horizons.meta.places; // { madrid: { latDeg, lonDeg }, ... }

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** Angle between two directions on the sky, in degrees. */
function separationDeg(a, b) {
  const rad = Math.PI / 180;
  const cos =
    Math.sin(a.altDeg * rad) * Math.sin(b.altDeg * rad) +
    Math.cos(a.altDeg * rad) * Math.cos(b.altDeg * rad) * Math.cos((a.azDeg - b.azDeg) * rad);
  return Math.acos(Math.min(1, cos)) / rad;
}

describe("Sun, Moon and planets far from Montevideo vs JPL Horizons", () => {
  // Same calculations as for the FING (better than 1′ there). Low down,
  // refraction models differ a little: below the horizon it is not applied
  // the same way, so only objects above -1° are compared.
  const above = horizons.positions.filter((p) => p.altDeg > -1);

  it("has positions above the horizon in the three places", () => {
    for (const place of Object.keys(PLACES)) expect(above.some((p) => p.place === place)).toBe(true);
  });

  it.each(above)("$place: $body at $utc", ({ place, body, utc, altDeg, azDeg }) => {
    const ours = bodyPosition(body, new Date(utc), toObserver({ ...PLACES[place], heightM: 0 }));
    // 1′ = 0.017°, far below the 0.1° the project asks for
    expect(separationDeg(ours, { altDeg, azDeg })).toBeLessThan(1 / 60);
  });
});

describe("rise, transit and set far from Montevideo vs JPL Horizons", () => {
  // Horizons gives whole minutes, so ours land up to a minute away.
  // Measured on 2026-12-11: at most 60 s everywhere, Reykjavik included
  // (rise 59 s, set 58 s, transit 56 s). At the FING rise and set differ up
  // to 112 s: the sites here are at 0 m, which backs the guess in
  // events.test.js that the extra there is the dip of the horizon for 37 m.
  const toleranceMs = (place, type) => (type === "transit" ? MINUTE_MS : 1.5 * MINUTE_MS);

  it.each(horizons.events)("$place: $body $type at $utc", ({ place, body, type, utc }) => {
    const location = { ...PLACES[place], heightM: 0 };
    const expected = new Date(utc);
    const target = { kind: "body", id: body };
    const ours =
      type === "transit"
        ? nearestCulmination(target, expected, location).date
        : nextRiseSet(target, new Date(expected - 3 * HOUR_MS), location, type);
    expect(Math.abs(ours - expected)).toBeLessThanOrEqual(toleranceMs(place, type));
  });
});

describe("the night anywhere up to 65° of latitude", () => {
  const moments = ["2026-06-21T00:00:00Z", "2026-06-21T12:00:00Z", "2026-12-21T00:00:00Z", "2026-12-21T12:00:00Z"];
  const corners = [];
  for (const latDeg of [MAX_ABS_LAT_DEG, -MAX_ABS_LAT_DEG]) {
    for (const lonDeg of [-179.99, 0, 179.99]) corners.push({ latDeg, lonDeg, timeZone: "UTC" });
  }

  it.each(corners)("has a sunset and a sunrise at $latDeg°, $lonDeg°", (location) => {
    for (const iso of moments) {
      const date = new Date(iso);
      const night = nightAround(date, location);
      expect(night.sunset < night.sunrise).toBe(true);
      expect(nightsBetween(new Date(date - 12 * HOUR_MS), new Date(+date + 12 * HOUR_MS), location).length).toBeGreaterThan(0);
      expect(() => tonightSky(date, location, {})).not.toThrow();
    }
  });

  it("finds events from Madrid too", () => {
    const events = skyEvents(new Date("2026-12-11T12:00:00Z"), { ...PLACES.madrid, timeZone: "Europe/Madrid" }, {}, 30);
    expect(events.some((event) => event.type === "moonPhase")).toBe(true);
  });

  it("at Reykjavik in June the sky never gets fully dark", () => {
    const night = nightAround(new Date("2027-06-21T00:00:00Z"), PLACES.reykjavik);
    expect(night.darkFrom).toBeNull();
  });
});

describe("distanceKm and roundCoordDeg", () => {
  it("one degree of latitude is 111.2 km", () => {
    expect(distanceKm({ latDeg: 0, lonDeg: 0 }, { latDeg: 1, lonDeg: 0 })).toBeCloseTo(111.19, 1);
    expect(distanceKm({ latDeg: -35, lonDeg: -56 }, { latDeg: -34, lonDeg: -56 })).toBeCloseTo(111.19, 1);
  });

  it("the Pocitos landscape point is 2.5 km from the FING, and Madrid is far away", () => {
    expect(distanceKm(FING, { latDeg: -34.90951, lonDeg: -56.1425 })).toBeCloseTo(2.5, 1);
    // Montevideo–Madrid great circle: about 9,950 km
    expect(distanceKm(FING, PLACES.madrid)).toBeGreaterThan(9900);
    expect(distanceKm(FING, PLACES.madrid)).toBeLessThan(10000);
    expect(MONTEVIDEO_RADIUS_KM).toBe(20);
  });

  it("keeps two decimals (about 1 km)", () => {
    expect(roundCoordDeg(-34.919734)).toBe(-34.92);
    expect(roundCoordDeg(-56.16687)).toBe(-56.17);
    expect(roundCoordDeg(40.41678)).toBe(40.42);
  });
});
