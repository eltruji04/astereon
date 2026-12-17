/**
 * Sky events, against outside sources:
 * - shower maxima: the times printed in the IMO calendars for 2026 and 2027;
 * - full and new Moons: the US Naval Observatory (tests/fixtures/usno-moon-phases.json);
 * - eclipses: NASA, Fred Espenak (tests/fixtures/nasa-eclipses.json, copied by hand);
 * - conjunctions: JPL Horizons (tests/fixtures/horizons-conjunctions.json).
 */
import { readFileSync } from "node:fs";
import { SearchGlobalSolarEclipse } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import { satelliteRecord } from "../../src/astro/satellites.js";
import {
  ISS_PASSES_LISTED,
  conjunctionEvents,
  eclipseEvents,
  issPassEvents,
  lunarEclipsesBetween,
  meteorShowerEvents,
  momentOfSolarLongitude,
  moonPhaseEvents,
  separationDeg,
  skyEvents,
  solarLongitudeJ2000Deg,
} from "../../src/astro/skyEvents.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf-8"));
const { showers } = read("../../public/data/meteors.json");
const usno = read("../fixtures/usno-moon-phases.json");
const nasa = read("../fixtures/nasa-eclipses.json");
const horizons = read("../fixtures/horizons-conjunctions.json");
const shower = (id) => showers.find((s) => s.id === id);
const MINUTE_MS = 60_000;
const minutesApart = (a, b) => Math.abs(new Date(a) - new Date(b)) / MINUTE_MS;

describe("meteor shower maxima against the IMO calendars", () => {
  // Maximum times printed in the IMO's 2026 and 2027 Meteor Shower Calendars
  // (J. Rendtel, ed.), next to the solar longitude in meteors.json
  it.each([
    ["gem", "2026-12-01T00:00:00Z", "2026-12-14T14:00:00Z"], // 2026 calendar: December 14, 14h UT
    ["urs", "2026-12-01T00:00:00Z", "2026-12-22T22:00:00Z"], // 2026 calendar: December 22, 22h UT
    ["qua", "2026-12-15T00:00:00Z", "2027-01-04T03:25:00Z"], // 2027 calendar: January 4, 03h25m UT
    ["lyr", "2027-03-01T00:00:00Z", "2027-04-23T01:40:00Z"], // 2027 calendar: April 23, 01h40m UT
  ])("%s: within an hour of the calendar's time", (id, from, expected) => {
    const peak = momentOfSolarLongitude(shower(id).peakSolarLonDeg, new Date(from));
    expect(minutesApart(peak, expected)).toBeLessThan(60);
  });

  it("measures the solar longitude from the J2000.0 equinox, as the IMO does", () => {
    // Quadrantids 2027: λ⊙ = 283.15° on January 4 at 03h25m UT
    expect(solarLongitudeJ2000Deg(new Date("2027-01-04T03:25:00Z"))).toBeCloseTo(283.15, 1);
  });

  it("tells how the Geminids look from Montevideo on the night of their maximum", () => {
    const [gem] = meteorShowerEvents(
      [shower("gem")],
      new Date("2026-12-11T12:00:00Z"),
      new Date("2026-12-31T00:00:00Z"),
      FING,
    );
    // The radiant (δ = +33°) culminates at 90° − (34.9° + 33°) ≈ 22° over the north
    expect(gem.radiantMaxAltDeg).toBeGreaterThan(20);
    expect(gem.radiantMaxAltDeg).toBeLessThan(23);
    // 150 × sin(22°) ≈ 56 per hour under a very dark sky
    expect(gem.ratePerHour).toBeGreaterThan(50);
    expect(gem.ratePerHour).toBeLessThan(60);
    // The darkest hours of the night of December 13 to 14, local time
    expect(gem.date > new Date("2026-12-14T03:00:00Z") && gem.date < new Date("2026-12-14T08:00:00Z")).toBe(true);
  });

  it("leaves out showers whose radiant never rises over Montevideo in the dark", () => {
    // Quadrantids (δ = +49°) and Ursids (δ = +76°): from 35° south they stay below the horizon
    const events = meteorShowerEvents(
      [shower("qua"), shower("urs")],
      new Date("2026-12-15T00:00:00Z"),
      new Date("2027-01-10T00:00:00Z"),
      FING,
    );
    expect(events).toEqual([]);
  });
});

describe("full and new Moons against the US Naval Observatory", () => {
  const phases = moonPhaseEvents(new Date("2026-12-01T00:00:00Z"), new Date("2031-12-31T00:00:00Z"));
  const expected = usno.phases.filter((p) => p.phase === "New Moon" || p.phase === "Full Moon");

  it("finds the same ones, within 2 minutes", () => {
    for (const want of expected) {
      const match = phases.find((p) => minutesApart(p.date, want.utc) < 2);
      expect(match, want.utc).toBeDefined();
      expect(match.phase).toBe(want.phase === "New Moon" ? "new" : "full");
    }
  });
});

describe("eclipses against NASA", () => {
  const site = { ...nasa.site, timeZone: "America/Montevideo" };

  it.each(nasa.localSolar.map((e) => [e.date, e]))("solar eclipse of %s seen from Montevideo", (date, want) => {
    const from = new Date(new Date(date) - 2 * 86_400_000);
    const [eclipse] = eclipseEvents(from, new Date(new Date(date).getTime() + 2 * 86_400_000), site).filter(
      (e) => e.type === "solarEclipse",
    );
    expect(eclipse.kind).toBe("partial");
    expect(minutesApart(eclipse.begin, want.beginUtc)).toBeLessThan(1);
    expect(minutesApart(eclipse.date, want.maximumUtc)).toBeLessThan(1);
    expect(minutesApart(eclipse.end, want.endUtc)).toBeLessThan(1);
    expect(Math.abs(eclipse.sunAltDeg - want.maximumSunAltDeg)).toBeLessThan(1);
    expect(Math.abs(eclipse.obscuration - want.obscuration)).toBeLessThan(0.01);
  });

  it("the annular eclipse of 2027 February 6: greatest eclipse where and when NASA says", () => {
    const [want] = nasa.globalSolar;
    const eclipse = SearchGlobalSolarEclipse(new Date("2027-02-01T00:00:00Z"));
    expect(eclipse.kind).toBe(want.kind);
    expect(minutesApart(eclipse.peak.date, want.greatestUtc)).toBeLessThan(1);
    expect(Math.abs(eclipse.latitude - want.latDeg)).toBeLessThan(0.2);
    expect(Math.abs(eclipse.longitude - want.lonDeg)).toBeLessThan(0.2);
  });

  it.each(nasa.lunar.map((e) => [e.date, e]))("lunar eclipse of %s: middle and length", (date, want) => {
    // NASA gives Terrestrial Time (TD): UT = TD − ΔT
    const greatestUtc = new Date(new Date(want.greatestTd) - want.deltaTSeconds * 1000);
    const [eclipse] = lunarEclipsesBetween(
      new Date(new Date(date) - 2 * 86_400_000),
      new Date(new Date(date).getTime() + 2 * 86_400_000),
    );
    expect(eclipse.kind).toBe(want.kind);
    expect(minutesApart(eclipse.date, greatestUtc)).toBeLessThan(2);
    expect(Math.abs((eclipse.end - eclipse.begin) / MINUTE_MS - want.penumbralDurationMinutes)).toBeLessThan(2);
  });

  it("lists only the eclipses that can be seen from the FING", () => {
    const events = eclipseEvents(new Date("2027-01-01T00:00:00Z"), new Date("2027-12-31T00:00:00Z"), FING);
    // 2027 February 6 (partial here, 86 %), February 20 (Moon up, penumbral) and August 17 (Moon up);
    // not July 18 (Moon below the horizon) nor August 2 (total eclipse seen from Africa and Arabia)
    expect(events.map((e) => [e.type, e.date.toISOString().slice(0, 10)])).toEqual([
      ["solarEclipse", "2027-02-06"],
      ["lunarEclipse", "2027-02-20"],
      ["lunarEclipse", "2027-08-17"],
    ]);
  });
});

describe("conjunctions against JPL Horizons", () => {
  const events = conjunctionEvents(new Date("2026-12-11T12:00:00Z"), new Date("2027-03-11T00:00:00Z"), FING);

  it.each(horizons.conjunctions.map((c) => [c.bodies.join(" and "), c.utc, c]))("%s at %s", (_names, utc, want) => {
    const event = events.find((e) => e.bodies.join() === want.bodies.join() && minutesApart(e.date, utc) < 1);
    expect(event).toBeDefined();
    const [a, b] = want.positions.map((p) => ({ ra: p.raDeg / 15, dec: p.decDeg }));
    // Same separation as Horizons' positions, within 0.02° (the Moon moves 0.5° an hour)
    expect(Math.abs(event.sepDeg - separationDeg(a, b))).toBeLessThan(0.02);
  });

  it("only lists close pairs that can be seen in a dark sky", () => {
    for (const event of events) {
      expect(event.sepDeg).toBeLessThanOrEqual(3);
      expect(event.altDeg).toBeGreaterThanOrEqual(10);
    }
    // The Moon passes 0.8° from Mercury on 2027 January 8, but 5° from the Sun: left out
    expect(events.some((e) => e.bodies.includes("Mercury") && e.date < new Date("2027-01-15"))).toBe(false);
  });
});

describe("skyEvents", () => {
  const iss = satelliteRecord(read("../fixtures/celestrak-gp-2026-12-10.json").satellites[0].omm);

  it("lists only the next ISS passes", () => {
    expect(issPassEvents(iss, new Date("2026-12-11T00:00:00Z"), FING)).toHaveLength(ISS_PASSES_LISTED);
  });

  it("puts everything in date order, three months ahead", () => {
    const from = new Date("2026-12-11T12:00:00Z");
    const events = skyEvents(from, FING, { showers, issRecord: iss });
    const types = new Set(events.map((e) => e.type));
    expect([...types].sort()).toEqual([
      "conjunction",
      "issPass",
      "lunarEclipse",
      "meteors",
      "moonPhase",
      "solarEclipse",
    ]);
    for (let i = 1; i < events.length; i++) expect(events[i].date >= events[i - 1].date).toBe(true);
    expect(events.at(-1).date - from).toBeLessThan(91 * 86_400_000);
  });
});
