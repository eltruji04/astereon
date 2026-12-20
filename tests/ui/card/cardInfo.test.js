import { Constellation } from "astronomy-engine";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FING } from "../../../src/astro/location.js";
import texts from "../../../src/i18n/es.js";
import { satelliteRecord } from "../../../src/astro/satellites.js";
import { cardInfo, sizeText } from "../../../src/ui/card/cardInfo.js";

const { stars } = JSON.parse(readFileSync(new URL("../../../public/data/stars.json", import.meta.url), "utf-8"));
const { objects: deepSky } = JSON.parse(
  readFileSync(new URL("../../../public/data/deepsky.json", import.meta.url), "utf-8"),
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
    expect(info.subtitle).toBe("Supergigante blanco amarillenta · en la Quilla");
    expect(info.icon.kind).toBe("star");
    // Highest point: 90° − |−34.9° − (−52.7°)| = 72°, as it crosses the meridian
    expect(factsOf(info)).toEqual({
      Brillo: "-0,6 mag",
      "Altura ahora": "51° · sureste",
      Visible: "toda la noche",
      "Punto más alto": "01:49 · 72°",
      // 94.79 pc; F0 in Mamajek's table, 7220 K
      Distancia: "310 años luz",
      Temperatura: "7.000 °C",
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

  it("names a star without a proper name by its catalog name", () => {
    const info = cardInfo(star("hip-2021"), TONIGHT, FING, texts);
    expect(info.title).toBe("Beta Hydri");
    expect(info.subtitle).toBe("Subgigante amarilla · en la Hidra Macho");
    // Distance and temperature after the usual facts; "Qué es" and "Su nombre" after "Cómo observarlo"
    expect(info.facts.slice(-2).map((fact) => fact.label)).toEqual(["Distancia", "Temperatura"]);
    expect(info.sections.map((section) => section.title)).toEqual(["Qué es", "Su nombre"]);
  });

  it("offers to draw the path tonight, except for satellites", () => {
    expect(cardInfo(star("canopus"), TONIGHT, FING, texts).path).toBe(true);
    expect(cardInfo({ kind: "body", id: "Jupiter" }, TONIGHT, FING, texts).path).toBe(true);
  });

  it("keeps 'Estrella sin nombre' for the few with no catalog number", () => {
    const unnamed = stars.find((s) => s.name === null && s.hip === null && !s.hr);
    expect(cardInfo({ kind: "star", star: unnamed }, TONIGHT, FING, texts).title).toBe("Estrella sin nombre");
  });
});

describe("cardInfo for deep-sky objects", () => {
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

describe("cardInfo for satellites", () => {
  const { satellites } = JSON.parse(
    readFileSync(new URL("../../fixtures/celestrak-gp-2026-12-10.json", import.meta.url), "utf-8"),
  );
  const satellite = (id) => ({
    kind: "satellite",
    id,
    record: satelliteRecord(satellites.find((s) => s.id === id).omm),
  });

  it("describes the ISS during a visible pass", () => {
    // 2026-12-17 at 22:59:40 in Montevideo: the ISS is low in the south, still in sunlight
    const info = cardInfo(satellite("iss"), new Date("2026-12-18T01:59:40Z"), FING, texts, { simulated: true });
    expect(info.title).toBe("Estación Espacial Internacional");
    expect(info.subtitle).toMatch(/^Estación espacial · en órbita a 4\d\d km$/);
    expect(info.icon).toEqual({ kind: "satellite", id: "iss", lit: true });
    // It goes round the Earth many times a night: no path
    expect(info.path).toBeUndefined();
    const facts = factsOf(info);
    expect(facts["Altura a las 22:59"]).toBe("17° · sur");
    expect(facts["Luz del Sol"]).toBe("le da el Sol");
    expect(facts.Velocidad).toBe("27.500 km/h"); // 7,64 km/s around the Earth
    expect(facts["Datos de la órbita"]).toBe("jue 10 dic · 10:12");
    expect(info.howTo[0]).toBe(
      "A las 22:59 está al sur, a 17° sobre el horizonte, y le da el Sol: se ve como un punto que se mueve sin titilar.",
    );
    // The pass under way comes first (Heavens-Above: 22:58:27 to 23:00:24, 20° high)
    expect(info.passes.items[0]).toEqual({ day: "jue 17 dic", text: "22:58 → 23:00 · hasta 20° · al sur" });
    expect(info.passes.empty).toBeNull();
  });

  it("says when it is in the Earth's shadow", () => {
    const info = cardInfo(satellite("iss"), new Date("2026-12-18T02:01:00Z"), FING, texts);
    expect(factsOf(info)["Luz del Sol"]).toBe("en la sombra de la Tierra");
    expect(info.icon.lit).toBe(false);
    expect(info.howTo[0]).toMatch(/pero en la sombra de la Tierra: no se ve\.$/);
  });

  it("lists the next visible passes of Hubble, low in the north", () => {
    const info = cardInfo(satellite("hubble"), new Date("2026-12-11T01:30:00Z"), FING, texts);
    expect(factsOf(info)["Altura ahora"]).toBe("bajo el horizonte");
    expect(info.passes.items.map((p) => p.day)).toEqual(["vie 18 dic", "sáb 19 dic", "dom 20 dic"]);
    expect(info.passes.items[0].text).toBe("04:35 → 04:41 · hasta 22° · del noroeste al noreste");
  });

  it("does not guess a position from orbit data more than 30 days old", () => {
    const info = cardInfo(satellite("tiangong"), new Date("2027-02-01T00:00:00Z"), FING, texts);
    expect(info.howTo).toEqual([texts.card.satellite.tooOld]);
    expect(info.passes).toBeUndefined();
  });
});

describe("cardInfo: a very short pass", () => {
  it("shows one time when the whole visible part fits in a minute", () => {
    const { satellites } = JSON.parse(
      readFileSync(new URL("../../fixtures/celestrak-gp-2026-12-10.json", import.meta.url), "utf-8"),
    );
    const iss = { kind: "satellite", id: "iss", record: satelliteRecord(satellites.find((s) => s.id === "iss").omm) };
    // Heavens-Above: 2026-12-19 02:46:23 to 02:46:30 UTC (23:46 in Montevideo), 11° high
    const info = cardInfo(iss, new Date("2026-12-19T02:30:00Z"), FING, texts);
    expect(info.passes.items[0]).toEqual({ day: "vie 18 dic", text: "23:46 · hasta 11° · al suroeste" });
  });
});

describe("cardInfo for Jupiter's moons", () => {
  // 24/12/2026 at 03:30 in Montevideo: Europa in Jupiter's shadow, Callisto far to one side
  const NIGHT = new Date("2026-12-24T06:30:00Z");
  const FAR_NIGHT = new Date("2026-12-25T06:30:00Z"); // Io behind Jupiter

  it("says where Europa is and that it cannot be seen in Jupiter's shadow", () => {
    const info = cardInfo({ kind: "moon", id: "europa" }, NIGHT, FING, texts, { simulated: true });
    const facts = factsOf(info);
    expect(info.title).toBe("Europa");
    expect(info.subtitle).toBe("Luna de Júpiter · en Leo");
    expect(facts["Junto a Júpiter"]).toBe("en la sombra de Júpiter");
    expect(facts["Diámetro"]).toBe("3.122 km");
    expect(facts["Una vuelta a Júpiter"]).toBe("3,55 días");
    expect(info.howTo.at(-1)).toBe("Esta luna no se ve: está en la sombra de Júpiter.");
    expect(info.path).toBe(false);
  });

  it("gives how far and to which side a visible moon is", () => {
    const facts = factsOf(cardInfo({ kind: "moon", id: "callisto" }, NIGHT, FING, texts));
    expect(facts["Junto a Júpiter"]).toMatch(/^\d+,\d′ al (este|oeste|norte|sur)$/);
    expect(facts["Una vuelta a Júpiter"]).toBe("16,7 días");
  });

  it("says when a moon is behind Jupiter", () => {
    const facts = factsOf(cardInfo({ kind: "moon", id: "io" }, FAR_NIGHT, FING, texts));
    expect(facts["Junto a Júpiter"]).toBe("detrás de Júpiter");
  });
});
