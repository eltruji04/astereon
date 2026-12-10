/**
 * The card texts mention how stars look from Montevideo ("llega a 72° de
 * altura", "nunca se pone"). Those facts are not copied from any source:
 * they come from geometry, so this test recomputes each one.
 *
 * A star crosses the meridian at its highest point, where
 *   highest altitude = 90° − |latitude − declination|
 * It never sets if it is closer to the south celestial pole than the pole's
 * own altitude (34.9° at the FING): declination < −(90° − 34.9°) = −55.1°.
 * Its lowest altitude is then |declination| − 55.1°.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nextRiseSet } from "../../src/astro/events.js";
import { FING } from "../../src/astro/location.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../../public/${path}`, import.meta.url), "utf-8"));
const { cards } = read("data/cards.json");
const starsById = new Map(read("data/stars.json").stars.map((s) => [s.id, s]));

const POLE_ALT_DEG = Math.abs(FING.latDeg);
const highestDeg = (star) => 90 - Math.abs(FING.latDeg - star.decDeg);
const neverSets = (star) => star.decDeg < -(90 - POLE_ALT_DEG);

const starCards = Object.entries(cards).filter(([key]) => starsById.has(key));

describe("Montevideo facts in the card texts", () => {
  it.each(starCards)("%s", (key, card) => {
    const star = starsById.get(key);
    const text = card.summary.es;

    // "llega a 72° de altura", "sube hasta 27°", "sube como mucho 9°"
    const highest = text.match(/(?:llega a|sube hasta|sube como mucho) (\d+)°/);
    if (highest) expect(Math.abs(Number(highest[1]) - highestDeg(star))).toBeLessThan(0.6);

    expect(text.includes("nunca se pone")).toBe(neverSets(star));

    // "a solo 2° del horizonte sur": its lowest point
    const lowest = text.match(/a solo (\d+)° del horizonte/);
    if (lowest) expect(Math.abs(Number(lowest[1]) - (Math.abs(star.decDeg) - (90 - POLE_ALT_DEG)))).toBeLessThan(0.6);

    // Every star card says something about Montevideo
    expect(text).toMatch(/Montevideo/);
  });

  it("Canopus spends more than 21 hours a day above the horizon", () => {
    const star = starsById.get("canopus");
    const target = { kind: "star", raHours: star.raHours, decDeg: star.decDeg };
    const rise = nextRiseSet(target, new Date("2026-12-11T00:00:00Z"), FING, "rise");
    const set = nextRiseSet(target, rise, FING, "set");
    expect((set - rise) / 3_600_000).toBeGreaterThan(21);
    expect(cards.canopus.summary.es).toContain("más de 21 horas");
  });

  it("Canopus never rises from Madrid (40.4° N)", () => {
    // From latitude +40.4°, its highest altitude is 90° − (40.4° + 52.7°) < 0
    expect(90 - (40.4 - starsById.get("canopus").decDeg)).toBeLessThan(0);
  });
});
