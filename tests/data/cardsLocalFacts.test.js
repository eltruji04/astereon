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
import { nearestCulmination, nextRiseSet } from "../../src/astro/events.js";
import { FING } from "../../src/astro/location.js";
import { findPasses, satelliteRecord } from "../../src/astro/satellites.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../../public/${path}`, import.meta.url), "utf-8"));
const { cards } = read("data/cards.json");
const starsById = new Map(read("data/stars.json").stars.map((s) => [s.id, s]));

const POLE_ALT_DEG = Math.abs(FING.latDeg);
const highestDeg = (star) => 90 - Math.abs(FING.latDeg - star.decDeg);
const neverSets = (star) => star.decDeg < -(90 - POLE_ALT_DEG);

const starCards = Object.entries(cards).filter(([key]) => starsById.has(key));
const deepSkyById = new Map(read("data/deepsky.json").objects.map((o) => [o.id, o]));
const deepSkyCards = Object.entries(cards).filter(([key]) => deepSkyById.has(key));

/** How each fact is worded in each language. */
const WORDS = {
  es: {
    highest: /(?:llega a|suben? hasta|sube como mucho) (\d+)°/,
    neverSets: "nunca se pone",
    lowest: /a solo (\d+)° del horizonte/,
    month: /a medianoche en (\p{L}+)/u,
    inclination: /hasta los (\d+,\d)° de latitud/,
    overhead: /justo por encima/,
    hubble: /hacia el norte, a 30° de altura como mucho/,
    canopus: "más de 21 horas",
  },
  en: {
    highest: /(?:reaches|rises? to|rises at most) (\d+)°/,
    neverSets: "never sets",
    lowest: /only (\d+)° above the \w+ horizon/,
    month: /at midnight in (\p{L}+)/u,
    inclination: /up to (\d+\.\d)° of latitude/,
    overhead: /right overhead/,
    hubble: /toward the north, at most 30° high/,
    canopus: "more than 21 hours",
  },
};
const LANGS = Object.keys(WORDS);
const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/**
 * The month in which an object is highest at midnight (00:00 in Montevideo):
 * the day of 2026 when its crossing of the meridian is closest to midnight.
 * Checked day by day: near the end of a month, a step of a few days could
 * land on the wrong side of it (the Ptolemy Cluster is highest at midnight on 2 July).
 */
function midnightMonth(object) {
  const target = { kind: "star", raHours: object.raHours, decDeg: object.decDeg };
  let best = null;
  for (let day = 0; day < 365; day++) {
    const midnight = new Date(Date.UTC(2026, 0, 1 + day, 3, 0));
    const offMs = Math.abs(nearestCulmination(target, midnight, FING).date - midnight);
    if (!best || offMs < best.offMs) best = { offMs, month: midnight.getUTCMonth() };
  }
  return { es: MONTHS[best.month], en: MONTHS_EN[best.month] };
}

describe("Montevideo facts in the card texts", () => {
  it.each(starCards.flatMap(([key, card]) => LANGS.map((lang) => [key, lang, card])))("%s (%s)", (key, lang, card) => {
    const star = starsById.get(key);
    const text = card.summary[lang];
    const w = WORDS[lang];

    // "llega a 72° de altura", "sube hasta 27°", "sube como mucho 9°" ("reaches 72° high"...)
    const highest = text.match(w.highest);
    if (highest) expect(Math.abs(Number(highest[1]) - highestDeg(star))).toBeLessThan(0.6);

    expect(text.includes(w.neverSets)).toBe(neverSets(star));

    // "a solo 2° del horizonte sur": its lowest point
    const lowest = text.match(w.lowest);
    if (lowest) expect(Math.abs(Number(lowest[1]) - (Math.abs(star.decDeg) - (90 - POLE_ALT_DEG)))).toBeLessThan(0.6);

    // Every star card says something about Montevideo
    expect(text).toMatch(/Montevideo/);
  });

  it("both languages give the same numbers", () => {
    // The English text says the same as the Spanish one: same heights and degrees
    const numbers = (text) => (text.match(/\d+(?=°)/g) ?? []).join(" ");
    for (const [key, card] of Object.entries(cards))
      expect(numbers(card.summary.en), key).toBe(numbers(card.summary.es));
  });

  it("Canopus spends more than 21 hours a day above the horizon", () => {
    const star = starsById.get("canopus");
    const target = { kind: "star", raHours: star.raHours, decDeg: star.decDeg };
    const rise = nextRiseSet(target, new Date("2026-12-11T00:00:00Z"), FING, "rise");
    const set = nextRiseSet(target, rise, FING, "set");
    expect((set - rise) / 3_600_000).toBeGreaterThan(21);
    for (const lang of LANGS) expect(cards.canopus.summary[lang]).toContain(WORDS[lang].canopus);
  });

  it("Canopus never rises from Madrid (40.4° N)", () => {
    // From latitude +40.4°, its highest altitude is 90° − (40.4° + 52.7°) < 0
    expect(90 - (40.4 - starsById.get("canopus").decDeg)).toBeLessThan(0);
  });
});

describe("Montevideo facts in the deep-sky card texts", () => {
  it("has the 12 deep-sky cards", () => {
    expect(deepSkyCards).toHaveLength(12);
  });

  it.each(deepSkyCards.flatMap(([key, card]) => LANGS.map((lang) => [key, lang, card])))(
    "%s (%s)",
    (key, lang, card) => {
      const object = deepSkyById.get(key);
      const text = card.summary[lang];
      const w = WORDS[lang];

      // "llega a 77° de altura", "suben hasta 31°", "sube como mucho 14°"
      const highest = text.match(w.highest);
      if (highest) expect(Math.abs(Number(highest[1]) - highestDeg(object))).toBeLessThan(0.6);

      expect(text.includes(w.neverSets)).toBe(neverSets(object));

      // "pasa por lo más alto a medianoche en octubre" ("is highest at midnight in October")
      const month = text.match(w.month);
      expect(month, "says when it is highest at midnight").not.toBeNull();
      expect(month[1]).toBe(midnightMonth(object)[lang]);

      expect(text).toMatch(/Montevideo/);
    },
  );
});

describe("Montevideo facts in the satellite card texts", () => {
  // The elements the texts were written with (the app's file changes every 6 hours)
  const { satellites } = JSON.parse(
    readFileSync(new URL("../fixtures/celestrak-gp-2026-12-10.json", import.meta.url), "utf-8"),
  );
  /** Every pass over the FING in 20 days, visible or not. */
  const passesOf = (id) =>
    findPasses(satelliteRecord(satellites.find((s) => s.id === id).omm), new Date("2026-12-10T12:00:00Z"), FING, {
      days: 20,
      maxPasses: 500,
      onlyVisible: false,
    });
  const highestOf = (passes) => Math.max(...passes.map((p) => p.highest.altDeg));

  it.each(["iss", "tiangong", "hubble"].flatMap((id) => LANGS.map((lang) => [id, lang])))(
    "%s (%s): the inclination in the text is the orbit's",
    (id, lang) => {
      // "llega hasta los 51,6° de latitud": a satellite never goes farther from
      // the equator than its orbit's inclination
      const inclination = satellites.find((s) => s.id === id).omm.INCLINATION;
      const said = cards[id].summary[lang].match(WORDS[lang].inclination);
      expect(Number(said[1].replace(",", "."))).toBeCloseTo(inclination, 1);
    },
  );

  it("the ISS and Tiangong can pass almost overhead", () => {
    // Their orbits reach farther south than Montevideo (34.9°)
    expect(highestOf(passesOf("iss"))).toBeGreaterThan(80);
    expect(highestOf(passesOf("tiangong"))).toBeGreaterThan(80);
    for (const lang of LANGS) {
      expect(cards.iss.summary[lang]).toMatch(WORDS[lang].overhead);
      expect(cards.tiangong.summary[lang]).toMatch(WORDS[lang].overhead);
    }
  });

  it("Hubble is always seen to the north, at most 30° high", () => {
    const passes = passesOf("hubble");
    expect(highestOf(passes)).toBeLessThan(30.5);
    for (const pass of passes) {
      // Highest point between northwest and northeast
      const fromNorth = Math.min(pass.highest.azDeg, 360 - pass.highest.azDeg);
      expect(fromNorth).toBeLessThan(45);
    }
    for (const lang of LANGS) expect(cards.hubble.summary[lang]).toMatch(WORDS[lang].hubble);
  });
});
