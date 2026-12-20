/**
 * Checks public/data/cards.json: every card belongs to an object the app
 * draws, has a text, and every photo has its credit, license, source and
 * file. The project rule: nothing without credit, license and source.
 */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOON_IDS } from "../../src/astro/jupiterMoons.js";
import { BODY_IDS } from "../../src/astro/solarSystem.js";
import texts from "../../src/i18n/es.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../../public/${path}`, import.meta.url), "utf-8"));
const { meta, cards } = read("data/cards.json");
const { stars } = read("data/stars.json");
const { objects: deepSky } = read("data/deepsky.json");
const { satellites } = read("data/satellites.json");

const knownKeys = new Set([
  ...stars.map((s) => s.id),
  ...BODY_IDS.map((id) => id.toLowerCase()),
  ...deepSky.map((o) => o.id),
  ...satellites.map((s) => s.id),
  ...MOON_IDS,
]);
const entries = Object.entries(cards);
const isHttps = (url) => new URL(url).protocol === "https:";

describe("cards.json", () => {
  it("says where its texts come from", () => {
    expect(meta.description).toBeTruthy();
  });

  it("has a card for every Solar System body", () => {
    for (const id of BODY_IDS) expect(cards[id.toLowerCase()]).toBeDefined();
  });

  it("has a card with a photo for every deep-sky object", () => {
    for (const object of deepSky) expect(cards[object.id]?.image, object.id).toBeDefined();
  });

  it("has a card for each of Jupiter's four big moons", () => {
    for (const id of MOON_IDS) expect(cards[id], id).toBeDefined();
  });

  it.each(entries.filter(([, card]) => card.curious))("%s has its curious fact in both languages", (_key, card) => {
    expect(card.curious.es.length).toBeGreaterThan(40);
    expect(card.curious.en.length).toBeGreaterThan(40);
  });

  it("has a curious fact and a photo for each of Jupiter's moons", () => {
    for (const id of MOON_IDS) {
      expect(cards[id].curious, id).toBeDefined();
      expect(cards[id].image, id).toBeDefined();
    }
  });

  it("has a card for every satellite", () => {
    for (const satellite of satellites) expect(cards[satellite.id], satellite.id).toBeDefined();
  });

  it.each(entries)("%s belongs to an object in the sky", (key) => {
    expect(knownKeys.has(key)).toBe(true);
  });

  it.each(entries)("%s has a text and the sources of its facts", (_key, card) => {
    expect(card.summary.es.length).toBeGreaterThan(40);
    expect(card.summary.en.length).toBeGreaterThan(40);
    expect(card.sources.length).toBeGreaterThan(0);
    for (const source of card.sources) {
      expect(source.label).toBeTruthy();
      expect(isHttps(source.url)).toBe(true);
    }
  });

  it.each(entries)("%s has links that open over https", (_key, card) => {
    expect(card.links.length).toBeGreaterThan(0);
    for (const link of card.links) {
      expect(link.label.es).toBeTruthy();
      expect(link.label.en).toBeTruthy();
      // One address for every language, or one per language (Wikipedia in Spanish and in English)
      const urls = typeof link.url === "string" ? [link.url] : [link.url.es, link.url.en];
      for (const url of urls) expect(isHttps(url)).toBe(true);
      if (typeof link.url !== "string") expect(link.url.en).toMatch(/^https:\/\/en\.wikipedia\.org\/wiki\//);
    }
  });

  it.each(entries.filter(([, card]) => card.image))(
    "%s: the photo has credit, license, source and its file",
    (_key, { image }) => {
      if (typeof image.credit === "string") expect(image.credit).toBeTruthy();
      else expect(image.credit.es && image.credit.en).toBeTruthy();
      expect(image.license).toBeTruthy();
      expect(image.license in texts.card.licenses || /^CC /.test(image.license)).toBe(true);
      expect(isHttps(image.sourceUrl)).toBe(true);
      expect(image.alt.es).toBeTruthy();
      expect(image.alt.en).toBeTruthy();
      expect(image.width).toBeGreaterThan(0);
      expect(image.height).toBeGreaterThan(0);
      expect(existsSync(new URL(`../../public/${image.file}`, import.meta.url))).toBe(true);
    },
  );
});
