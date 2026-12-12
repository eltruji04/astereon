/**
 * "Tonight in 30 seconds" (step 32): what can be seen in one night, against
 * outside sources.
 * - JPL Horizons (tests/fixtures/horizons-events.json): the Sun's and the
 *   Moon's rise and set, and when Saturn sets and Jupiter and Mars rise,
 *   on the night of December 10, 2026.
 * - Heavens-Above (tests/fixtures/heavens-above-passes.json): the ISS's
 *   visible passes, with the orbit of the same day.
 * - The events of step 31 (meteor showers, conjunctions), already checked
 *   against the IMO and Horizons in skyEvents.test.js, show up on their night.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nightAround } from "../../src/astro/events.js";
import { FING } from "../../src/astro/location.js";
import { DARK_ENOUGH_SUN_ALT_DEG, VISIBLE_MIN_ALT_DEG, satelliteRecord } from "../../src/astro/satellites.js";
import { bodyPosition, toObserver } from "../../src/astro/solarSystem.js";
import { MIN_VISIBLE_MIN, STEP_MIN, tonightSky } from "../../src/astro/tonightSky.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf-8"));
const horizons = read("../fixtures/horizons-events.json").events;
const heavensAboveFile = read("../fixtures/heavens-above-passes.json");
const heavensAbove = heavensAboveFile.passes.filter((p) => p.id === "iss");
// Heavens-Above was asked from this moment on: earlier passes are not in its list
const heavensAboveFrom = new Date(heavensAboveFile.meta.searchWindowUtc[0]);
const elements = read("../fixtures/celestrak-gp-2026-12-10.json").satellites;
const issRecord = satelliteRecord(elements.find((s) => s.id === "iss").omm);
const { showers } = read("../../public/data/meteors.json");

const MINUTE_MS = 60_000;
const horizonsTime = (body, type) => new Date(horizons.find((e) => e.body === body && e.type === type && e.utc < "2027").utc);
const minutesApart = (a, b) => Math.abs(a - b) / MINUTE_MS;
const observer = toObserver(FING);
const altAt = (id, date) => bodyPosition(id, date, observer).altDeg;

// Night of Thursday, December 10, 2026 (sunset 19:53 in Montevideo)
const dec10 = tonightSky(new Date("2026-12-10T21:00:00Z"), FING, { showers, issRecord });
// Night of Friday, December 11, 2026
const dec11 = tonightSky(new Date("2026-12-11T13:00:00Z"), FING, { showers, issRecord });

describe("the night, against JPL Horizons", () => {
  it("is the coming night, the same as the time control's", () => {
    expect(dec10.night).toEqual(nightAround(new Date("2026-12-10T21:00:00Z"), FING));
    // Horizons gives whole minutes
    expect(minutesApart(dec10.night.sunset, horizonsTime("Sun", "set"))).toBeLessThan(2);
    expect(minutesApart(dec10.night.sunrise, horizonsTime("Sun", "rise"))).toBeLessThan(2);
  });

  it("knows when the Moon sets", () => {
    expect(minutesApart(dec10.moon.set, horizonsTime("Moon", "set"))).toBeLessThan(2);
    expect(dec10.moon.rise).toBeNull(); // it rises after sunrise (10:14 UTC)
    // Up from sunset until it sets, to the sample
    expect(dec10.moon.up).toHaveLength(1);
    expect(dec10.moon.up[0].from).toEqual(dec10.night.sunset);
    expect(minutesApart(dec10.moon.up[0].to, dec10.moon.set)).toBeLessThan(STEP_MIN);
  });

  it("finds a thin waxing Moon, a few days after the new Moon of December 9", () => {
    expect(dec11.moon.waxing).toBe(true);
    expect(dec11.moon.litPct).toBeGreaterThan(3);
    expect(dec11.moon.litPct).toBeLessThan(15);
    // It sets about 22:13, before full darkness ends: up a small part of the dark hours
    expect(dec11.moon.darkUpFraction).toBeGreaterThan(0);
    expect(dec11.moon.darkUpFraction).toBeLessThan(0.25);
  });
});

describe("the planets that can be seen", () => {
  const planet = (sky, id) => sky.planets.find((p) => p.id === id);

  it("lists Saturn in the evening and Jupiter, Mars and Venus before dawn; not Mercury", () => {
    // Uranus and Neptune too (step 40), with binoculars
    expect(dec10.planets.map((p) => p.id).sort()).toEqual(["Jupiter", "Mars", "Neptune", "Saturn", "Uranus", "Venus"]);
    // Brightest first: Venus, Jupiter, Mars, Saturn, Uranus, Neptune
    expect(dec10.planets.map((p) => p.id)).toEqual(["Venus", "Jupiter", "Mars", "Saturn", "Uranus", "Neptune"]);
  });

  it("Saturn: from dusk until it gets 10° above the horizon, before Horizons' set", () => {
    const saturn = planet(dec10, "Saturn");
    const set = horizonsTime("Saturn", "set");
    expect(saturn.to < set).toBe(true);
    // From 10° to the horizon takes about 50 minutes at this latitude
    expect(minutesApart(saturn.to, set)).toBeGreaterThan(30);
    expect(minutesApart(saturn.to, set)).toBeLessThan(90);
    // It is already high at dusk: the window opens when the sky gets dark enough
    expect(altAt("Sun", saturn.from)).toBeLessThanOrEqual(DARK_ENOUGH_SUN_ALT_DEG);
    expect(altAt("Sun", new Date(saturn.from - STEP_MIN * MINUTE_MS))).toBeGreaterThan(DARK_ENOUGH_SUN_ALT_DEG);
  });

  it.each(["Jupiter", "Mars"])("%s: from a while after Horizons' rise, at 10° high", (id) => {
    const p = planet(dec10, id);
    const rise = horizonsTime(id, "rise");
    expect(p.from > rise).toBe(true);
    expect(minutesApart(p.from, rise)).toBeGreaterThan(30);
    expect(minutesApart(p.from, rise)).toBeLessThan(90);
    expect(altAt(id, p.from)).toBeGreaterThanOrEqual(VISIBLE_MIN_ALT_DEG);
    expect(altAt(id, new Date(p.from - STEP_MIN * MINUTE_MS))).toBeLessThan(VISIBLE_MIN_ALT_DEG);
  });

  it("gives each one's highest moment while visible, and leaves out very short windows", () => {
    for (const p of dec10.planets) {
      expect(p.to - p.from).toBeGreaterThanOrEqual(MIN_VISIBLE_MIN * MINUTE_MS);
      expect(p.best.date >= p.from && p.best.date <= p.to).toBe(true);
      expect(p.best.altDeg).toBeCloseTo(altAt(p.id, p.best.date), 6);
    }
  });
});

describe("tonight's events", () => {
  const hhmmss = (date) => date.toISOString().slice(11, 19);

  it("lists the ISS's visible passes of the night, as Heavens-Above does", () => {
    for (const sky of [dec10, dec11]) {
      const passes = sky.events.filter((e) => e.type === "issPass" && e.date > heavensAboveFrom);
      const expected = heavensAbove.filter((p) => new Date(p.highest) > sky.night.sunset && new Date(p.highest) < sky.night.sunrise);
      expect(passes).toHaveLength(expected.length);
      expect(expected.length).toBe(1);
      // Within 3 seconds (Heavens-Above gives whole seconds)
      expect(Math.abs(passes[0].pass.visible.highest.date - new Date(expected[0].highest))).toBeLessThan(3000);
      expect(hhmmss(passes[0].date)).toBe(hhmmss(passes[0].pass.visible.highest.date));
    }
  });

  it("includes the Geminids on the night of their maximum (December 13 to 14, 2026)", () => {
    const sky = tonightSky(new Date("2026-12-13T23:00:00Z"), FING, { showers });
    expect(sky.events.map((e) => e.type)).toContain("meteors");
    expect(sky.events.find((e) => e.type === "meteors").shower.id).toBe("gem");
    // Not the night before
    expect(dec11.events.some((e) => e.type === "meteors")).toBe(false);
  });

  it("includes the Moon and Jupiter together on January 23, 2027 (checked against Horizons in step 31)", () => {
    const sky = tonightSky(new Date("2027-01-23T23:00:00Z"), FING, { showers });
    const conjunction = sky.events.find((e) => e.type === "conjunction");
    expect(conjunction.bodies).toEqual(["Moon", "Jupiter"]);
    expect(conjunction.date > sky.night.sunset && conjunction.date < sky.night.sunrise).toBe(true);
  });

  it("only has events between sunset and sunrise, in order", () => {
    for (const sky of [dec10, dec11]) {
      for (const event of sky.events) {
        expect(event.date >= sky.night.sunset && event.date <= sky.night.sunrise).toBe(true);
      }
      const dates = sky.events.map((e) => e.date.getTime());
      expect(dates).toEqual([...dates].sort((a, b) => a - b));
    }
  });
});
