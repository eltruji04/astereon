import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createSkyContext, starToHorizontal } from "../../src/astro/coordinates.js";
import { nightAround } from "../../src/astro/events.js";
import { FING } from "../../src/astro/location.js";
import { bodyPosition, toObserver } from "../../src/astro/solarSystem.js";
import { temperatureK } from "../../src/astro/stellar.js";
import {
  MAX_STOPS,
  MIN_ALT_DEG,
  SEASON_HIGHLIGHTS,
  TOUR_DARK_SUN_ALT_DEG,
  TOUR_IDS,
  buildTours,
  highestTonight,
  spread,
  sweepOrder,
  tourMoment,
} from "../../src/astro/tours.js";

const data = (file) => JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url), "utf-8"));
const { stars } = data("stars.json");
const { objects: deepSky } = data("deepsky.json");
const { constellations } = data("constellations.json");
const { cards } = data("cards.json");

const MADRID = { latDeg: 40.42, lonDeg: -3.7, heightM: 0, timeZone: "Europe/Madrid" };
const QUITO = { latDeg: -0.18, lonDeg: -78.47, heightM: 0, timeZone: "America/Guayaquil" };

// 16/12/2026 at 22:30 in Montevideo, and at 15:00 (daytime)
const NIGHT = new Date("2026-12-17T01:30:00Z");
const DAY = new Date("2026-12-16T18:00:00Z");

const toursAt = (date, location = FING) => buildTours({ date, location, stars, deepSky, constellations });
const ids = (tour) => tour.stops.map((stop) => stop.target.id);
const byId = (tours, id) => tours.find((tour) => tour.id === id);

describe("tourMoment", () => {
  it("keeps the time shown when the sky is dark", () => {
    expect(tourMoment(NIGHT, FING)).toEqual({ date: NIGHT, moved: false });
  });

  it("by day, moves to the coming night, an hour after full darkness", () => {
    const { date, moved } = tourMoment(DAY, FING);
    const { darkFrom } = nightAround(DAY, FING);
    expect(moved).toBe(true);
    expect(Math.abs(date - (+darkFrom + 3_600_000))).toBeLessThanOrEqual(5 * 60_000);
    expect(date.getUTCMinutes() % 10).toBe(0);
    expect(bodyPosition("Sun", date, toObserver(FING)).altDeg).toBeLessThan(TOUR_DARK_SUN_ALT_DEG);
  });

  it("in the morning twilight, moves to the next night, not the one ending", () => {
    const dawn = new Date("2026-12-16T08:00:00Z"); // 05:00 in Montevideo, Sun a few degrees below the horizon
    const { date, moved } = tourMoment(dawn, FING);
    expect(moved).toBe(true);
    expect(date > dawn).toBe(true);
    expect(date - dawn).toBeGreaterThan(12 * 3_600_000);
  });
});

describe("sweepOrder and spread", () => {
  it("goes around by azimuth, starting after the widest gap", () => {
    const stops = [{ azDeg: 350 }, { azDeg: 10 }, { azDeg: 200 }, { azDeg: 30 }];
    // gaps: 10→30 20°, 30→200 170°, 200→350 150°, 350→10 20°: starts at 200
    expect(sweepOrder(stops).map((s) => s.azDeg)).toEqual([200, 350, 10, 30]);
  });

  it("takes items spread along a list, with the first and the last", () => {
    expect(spread([1, 2, 3, 4, 5, 6, 7, 8, 9], 3)).toEqual([1, 5, 9]);
    expect(spread([1, 2], 6)).toEqual([1, 2]);
  });
});

describe("buildTours: 16/12/2026, 22:30, from the FING", () => {
  const tours = toursAt(NIGHT);

  it("has every tour, in the list's order", () => {
    expect(tours.map((tour) => tour.id)).toEqual(TOUR_IDS);
  });

  it("every stop is high enough for its tour", () => {
    for (const tour of tours.filter((t) => t.id !== "pole")) {
      for (const stop of tour.stops) expect(stop.altDeg).toBeGreaterThanOrEqual(MIN_ALT_DEG[tour.id]);
    }
  });

  it("the season: 8 highlights of December, every kind, each one with a card", () => {
    const season = byId(tours, "season");
    expect(season.stops).toHaveLength(MAX_STOPS.season);
    for (const id of ["Saturn", "pleiades", "orion-nebula", "lmc", "sirius", "canopus"])
      expect(ids(season)).toContain(id);
    const kinds = new Set(season.stops.map((stop) => stop.target.kind));
    expect([...kinds].sort()).toEqual(["body", "deepsky", "star"]);
    for (const { kind, id } of SEASON_HIGHLIGHTS)
      expect(cards[kind === "body" ? id.toLowerCase() : id], id).toBeDefined();
  });

  it("the season goes around the sky in one sweep", () => {
    const azimuths = byId(tours, "season").stops.map((stop) => stop.azDeg);
    const turns = azimuths.slice(1).map((az, i) => (az - azimuths[i] + 360) % 360);
    expect(turns.reduce((sum, turn) => sum + turn, 0)).toBeLessThan(360);
  });

  it("the planets tonight: the Moon, Saturn, and Uranus and Neptune for binoculars", () => {
    const planets = byId(tours, "planets");
    expect(ids(planets).sort()).toEqual(["Moon", "Neptune", "Saturn", "Uranus"]);
    expect(
      planets.stops
        .filter((stop) => stop.faint)
        .map((stop) => stop.target.id)
        .sort(),
    ).toEqual(["Neptune", "Uranus"]);
  });

  it("the brightest stars, in order, Sirius first", () => {
    const brightest = byId(tours, "brightest").stops;
    expect(brightest[0].target.id).toBe("sirius");
    expect(brightest.map((stop) => stop.rank)).toEqual(brightest.map((_, i) => i + 1));
    for (let i = 1; i < brightest.length; i++)
      expect(brightest[i].star.mag).toBeGreaterThanOrEqual(brightest[i - 1].star.mag);
  });

  it("the nearest stars, by distance, Sirius first (Alpha Centauri is too low)", () => {
    const nearest = byId(tours, "nearest").stops;
    expect(nearest[0].target.id).toBe("sirius");
    for (let i = 1; i < nearest.length; i++)
      expect(nearest[i].star.distPc).toBeGreaterThanOrEqual(nearest[i - 1].star.distPc);
  });

  it("the colors, from the hottest star to the coolest", () => {
    const colors = byId(tours, "colors").stops;
    expect(colors).toHaveLength(MAX_STOPS.colors);
    const kelvins = colors.map((stop) => temperatureK(stop.star));
    for (let i = 1; i < kelvins.length; i++) expect(kelvins[i]).toBeLessThanOrEqual(kelvins[i - 1]);
  });

  it("finding the south: the Cross, the Pointers, the pole at the latitude's height, and the south", () => {
    const pole = byId(tours, "pole").stops;
    expect(pole.map((stop) => stop.target.id)).toEqual(["Cru", "rigil-kentaurus", "pole", "horizon"]);
    expect(pole.every((stop) => stop.hemisphere === "south")).toBe(true);
    expect(pole[2].target).toMatchObject({ kind: "point", altDeg: Math.abs(FING.latDeg), azDeg: 180 });
    expect(pole[3].target).toMatchObject({ kind: "point", altDeg: 0, azDeg: 180 });
  });

  it("a stop is where the sky draws it", () => {
    const sirius = byId(tours, "brightest").stops[0];
    const expected = starToHorizontal(
      stars.find((s) => s.id === "sirius"),
      createSkyContext(NIGHT, FING),
    );
    expect(sirius.altDeg).toBeCloseTo(expected.altDeg, 6);
    expect(sirius.azDeg).toBeCloseTo(expected.azDeg, 6);
  });
});

describe("buildTours elsewhere", () => {
  it("from Madrid in June: summer stars, no Magellanic Clouds, and the north with Polaris", () => {
    const tours = toursAt(new Date("2026-06-20T23:00:00Z"), MADRID);
    const season = ids(byId(tours, "season"));
    expect(season).toContain("vega");
    expect(season).not.toContain("lmc");
    expect(ids(byId(tours, "pole"))).toEqual(["UMa", "dubhe", "polaris", "horizon"]);
  });

  it("near the equator there is no way to the pole", () => {
    expect(byId(toursAt(new Date("2026-12-17T04:00:00Z"), QUITO), "pole").stops).toEqual([]);
  });

  it("never stops twice at the same spot (Rigil Kentaurus and Toliman)", () => {
    // 16/12/2026 at 05:00 in Montevideo: Alpha Centauri is high in the south-east
    const nearest = ids(byId(toursAt(new Date("2026-12-16T08:00:00Z")), "nearest"));
    expect(nearest).toContain("rigil-kentaurus");
    expect(nearest).not.toContain("toliman");
  });
});

describe("highestTonight", () => {
  it("Orion's Nebula culminates during the night of 16/12 (around 00:40 in Montevideo)", () => {
    const nebula = deepSky.find((o) => o.id === "orion-nebula");
    const highest = highestTonight({ kind: "star", raHours: nebula.raHours, decDeg: nebula.decDeg }, NIGHT, FING);
    expect(highest.when).toBe("at");
    expect(highest.past).toBe(false);
    expect(highest.altDeg).toBeCloseTo(90 - Math.abs(FING.latDeg - nebula.decDeg), 0);
  });

  it("Saturn was highest before sunset: it goes down all night", () => {
    expect(highestTonight({ kind: "body", id: "Saturn" }, NIGHT, FING).when).toBe("falling");
  });
});
