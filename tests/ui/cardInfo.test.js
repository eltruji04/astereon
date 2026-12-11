import { Constellation } from "astronomy-engine";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import texts from "../../src/i18n/es.js";
import { cardInfo, sizeText } from "../../src/ui/cardInfo.js";

const { stars } = JSON.parse(
  readFileSync(new URL("../../public/data/stars.json", import.meta.url), "utf-8"),
);
const { objects: deepSky } = JSON.parse(
  readFileSync(new URL("../../public/data/deepsky.json", import.meta.url), "utf-8"),
);
const star = (id) => ({ kind: "star", star: stars.find((s) => s.id === id) });
const dso = (id) => ({ kind: "deepsky", object: deepSky.find((o) => o.id === id) });
const body = (id) => ({ kind: "body", id });

/** Tonight at 22:30 in Montevideo. */
const TONIGHT = new Date("2026-12-11T01:30:00Z");
const factsOf = (info) => Object.fromEntries(info.facts.map((f) => [f.label, f.value]));

describe("cardInfo", () => {
  it("describes Canopus", () => {
    const info = cardInfo(star("canopus"), TONIGHT, FING, texts);
    expect(info.title).toBe("Canopus");
    expect(info.subtitle).toBe("Estrella · en la Quilla");
    expect(info.icon.kind).toBe("star");
    // Highest point: 90° − |−34.9° − (−52.7°)| = 72°, as it crosses the meridian
    expect(factsOf(info)).toEqual({
      Brillo: "-0,6 mag",
      "Altura ahora": "51° · sureste",
      Visible: "toda la noche",
      "Punto más alto": "01:49 · 72°",
    });
    expect(info.howTo).toEqual([
      "Ahora está al sureste, a 51° sobre el horizonte.",
      "Va a estar en su punto más alto a las 01:49.",
    ]);
  });

  it("names the picked time instead of 'now' when the time control is used", () => {
    const info = cardInfo(star("canopus"), TONIGHT, FING, texts, { simulated: true });
    expect(factsOf(info)["Altura a las 22:30"]).toBe("51° · sureste");
    expect(info.howTo[0]).toBe("A las 22:30 está al sureste, a 51° sobre el horizonte.");
  });

  it("describes Saturn, with its distance and when it sets", () => {
    const info = cardInfo(body("Saturn"), TONIGHT, FING, texts);
    expect(info.title).toBe("Saturno");
    expect(info.subtitle).toBe("Planeta · en la Ballena");
    // JPL Horizons: sets at 05:00 UT = 02:00 in Montevideo, whole minutes
    // (see tests/astro/events.test.js)
    expect(factsOf(info)).toEqual({
      Brillo: "0,6 mag",
      "Altura ahora": "40° · noroeste",
      "Se pone": "01:58",
      Distancia: "9,05 UA",
    });
    expect(info.howTo[1]).toBe("Estuvo en su punto más alto a las 19:59.");
  });

  it("shows how much of the Moon is lit, and that it does not rise tonight", () => {
    const facts = factsOf(cardInfo(body("Moon"), TONIGHT, FING, texts));
    expect(facts.Iluminada).toMatch(/^\d+ %$/);
    expect(facts.Visible).toBe("no esta noche");
    expect(facts.Distancia).toMatch(/^\d{3}\.\d00 km$/);
  });

  it("warns never to look at the Sun", () => {
    const info = cardInfo(body("Sun"), TONIGHT, FING, texts);
    expect(info.howTo[0]).toBe(texts.card.sunWarning);
    expect(info.howTo[1]).toBe("Ahora está debajo del horizonte.");
  });

  it("has a Spanish name for each of the 88 constellations", () => {
    const symbols = Object.keys(texts.constellations);
    expect(symbols).toHaveLength(88);
    expect(texts.constellations.Car).toBe("la Quilla");
    expect(texts.constellations.Sgr).toBe("Sagitario");
  });

  it("finds a Spanish name for every constellation Astronomy Engine returns, all over the sky", () => {
    const found = new Set();
    for (let raHours = 0; raHours < 24; raHours += 0.1) {
      for (let decDeg = -89.5; decDeg <= 89.5; decDeg += 1) {
        found.add(Constellation(raHours, decDeg).symbol);
      }
    }
    expect(found.size).toBe(88);
    for (const symbol of found) expect(texts.constellations[symbol]).toBeDefined();
  });

  it("names a star without a proper name", () => {
    const unnamed = stars.find((s) => s.name === null);
    expect(cardInfo({ kind: "star", star: unnamed }, TONIGHT, FING, texts).title).toBe(
      "Estrella sin nombre",
    );
  });
});

describe("cardInfo for deep-sky objects (step 26)", () => {
  it("describes the Orion Nebula, with its size", () => {
    const info = cardInfo(dso("orion-nebula"), TONIGHT, FING, texts);
    expect(info.title).toBe("Nebulosa de Orión");
    expect(info.subtitle).toBe("Nebulosa · en Orión");
    expect(info.icon).toEqual({ kind: "deepsky", type: "nebula" });
    // It sits still among the stars: highest when it crosses the meridian,
    // 90° − |−34.9° − (−5.4°)| = 60°
    expect(factsOf(info)).toEqual({
      Brillo: "4,0 mag",
      Tamaño: "1,5° × 1,0°",
      "Altura ahora": "44° · noreste",
      Visible: "toda la noche",
      "Punto más alto": "01:01 · 60°",
    });
  });

  it("leaves out the brightness when the catalog has none (the Jewel Box)", () => {
    const facts = factsOf(cardInfo(dso("jewel-box"), TONIGHT, FING, texts));
    expect(facts.Brillo).toBeUndefined();
    expect(facts["Tamaño"]).toBe("8′");
    expect(cardInfo(dso("jewel-box"), TONIGHT, FING, texts).subtitle).toBe("Cúmulo abierto · en la Cruz del Sur");
  });
});

describe("sizeText", () => {
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  it("uses degrees from 1° up, and arcminutes below", () => {
    expect(sizeText([646, 550], texts.card, number)).toBe("10,8° × 9,2°");
    expect(sizeText([150, 150], texts.card, number)).toBe("2,5°");
    expect(sizeText([31.8, 31.8], texts.card, number)).toBe("32′");
    expect(sizeText([45, 30], texts.card, number)).toBe("45′ × 30′");
  });
});
