import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FING } from "../../../src/astro/location.js";
import { buildTours } from "../../../src/astro/tours.js";
import texts from "../../../src/i18n/es.js";
import { LEAD_MAX_CHARS, leadSentences, stopText, tourSummary } from "../../../src/ui/tours/tourText.js";

const data = (file) => JSON.parse(readFileSync(new URL(`../../../public/data/${file}`, import.meta.url), "utf-8"));
const { stars } = data("stars.json");
const { objects: deepSky } = data("deepsky.json");
const { constellations } = data("constellations.json");
const { cards } = data("cards.json");

const NIGHT = new Date("2026-12-17T01:30:00Z"); // 16/12/2026, 22:30 in Montevideo
const tours = buildTours({ date: NIGHT, location: FING, stars, deepSky, constellations });
const tour = (id) => tours.find((t) => t.id === id);
const context = {
  texts,
  date: NIGHT,
  location: FING,
  cards,
  starsById: new Map(stars.map((s) => [s.id, s])),
  deepSkyById: new Map(deepSky.map((o) => [o.id, o])),
  simulated: false,
};
const textOf = (tourId, targetId) => {
  const stop = tour(tourId).stops.find((s) => s.target.id === targetId);
  return stopText(tour(tourId), stop, stop, context);
};

describe("leadSentences", () => {
  it("takes two sentences when they fit, one otherwise", () => {
    expect(leadSentences("Uno dos. Tres cuatro. Cinco.")).toBe("Uno dos. Tres cuatro.");
    expect(leadSentences(`Corta. ${"X".repeat(LEAD_MAX_CHARS)}.`)).toBe("Corta.");
  });

  it("does not cut inside a number or before a lowercase word", () => {
    expect(leadSentences("Tiene 4.500 millones de años. Es una estrella.")).toBe(
      "Tiene 4.500 millones de años. Es una estrella.",
    );
    expect(leadSentences("Está a 160.000 años luz. Se ve.")).toBe("Está a 160.000 años luz. Se ve.");
  });

  it("starts every card's lead with its first whole sentence", () => {
    for (const [key, card] of Object.entries(cards)) {
      const lead = leadSentences(texts.pick(card.summary));
      expect(lead, key).toMatch(/[.!?»]$/);
      expect(texts.pick(card.summary).startsWith(lead), key).toBe(true);
    }
  });
});

describe("stopText", () => {
  it("the season: the card's lead and when it is highest tonight", () => {
    const nebula = textOf("season", "orion-nebula");
    expect(nebula.title).toBe("Nebulosa de Orión");
    expect(nebula.kind).toBe("Nebulosa");
    expect(nebula.where).toMatch(/^hacia el noreste · \d+° de altura$/);
    expect(nebula.why).toMatch(/^La Nebulosa de Orión es una nube enorme de gas/);
    expect(nebula.why).toMatch(
      /Su mejor momento esta noche: a las 00:\d\d, cuando llega a lo más alto \(60° de altura\)\.$/,
    );
    expect(nebula.hasCard).toBe(true);
  });

  it("says the time when the sky shows another one", () => {
    expect(
      stopText(tour("season"), tour("season").stops[0], tour("season").stops[0], { ...context, simulated: true }).where,
    ).toMatch(/ · a las 22:30$/);
  });

  it("the brightest: the rank and the magnitude, with a real minus sign", () => {
    expect(textOf("brightest", "sirius").why).toMatch(/^La más brillante de las que se ven ahora: magnitud −1,4 /);
    expect(textOf("brightest", "canopus").why).toMatch(
      /^La 2\.ª más brillante de las que se ven ahora: magnitud −0,6\./,
    );
  });

  it("the nearest: the distance and when its light left", () => {
    const sirius = textOf("nearest", "sirius").why;
    expect(sirius).toMatch(/^La más cercana de las que se ven ahora: está a 8,6 años luz\./);
    expect(sirius).toMatch(/hacia 2017\.$/); // 2026 − 8,6 años
  });

  it("the colors: what each color says about the temperature", () => {
    const first = tour("colors").stops[0];
    const text = stopText(tour("colors"), first, first, context).why;
    expect(text.startsWith(texts.tours.colorsFirst)).toBe(true);
    expect(text).toMatch(/Su superficie está a unos [\d.]+ °C/);
  });

  it("the planets: Uranus and Neptune need binoculars", () => {
    const neptune = textOf("planets", "Neptune").why;
    expect(neptune).toMatch(/A simple vista no se ve: hacen falta binoculares\./);
    expect(neptune.match(/binoculares/g)).toHaveLength(1);
    expect(textOf("planets", "Saturn").why).not.toMatch(/binoculares/);
  });

  it("finding the south: its own texts, with the latitude", () => {
    const pole = tour("pole");
    const [cross, , celestialPole] = pole.stops.map((stop) => stopText(pole, stop, stop, context));
    expect(cross.title).toBe("La Cruz del Sur");
    expect(cross.hasCard).toBe(false);
    expect(celestialPole.kind).toBe("Punto del cielo");
    expect(celestialPole.why).toMatch(/Está a 35° de altura, lo mismo que tu latitud\.$/);
  });
});

describe("tourSummary", () => {
  const summary = (id) =>
    tourSummary(tour(id), (stop) => stop.target.id, {
      texts,
      date: NIGHT,
      timeZone: FING.timeZone,
      latDeg: FING.latDeg,
    });

  it("names the season after the month of the place", () => {
    expect(summary("season").name).toBe("El cielo de diciembre");
    expect(summary("season").count).toBe("8 paradas");
  });

  it("lists the first three stops", () => {
    expect(summary("brightest").description).toBe("sirius, canopus, rigel…");
  });

  it("a tour with less than two stops says nothing can be seen", () => {
    const empty = { id: "deepsky", stops: [tour("deepsky").stops[0]] };
    const result = tourSummary(empty, () => "", { texts, date: NIGHT, timeZone: FING.timeZone, latDeg: FING.latDeg });
    expect(result).toEqual({ name: "Nebulosas, cúmulos y galaxias", description: texts.tours.none, count: "" });
  });
});
