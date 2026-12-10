import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import texts from "../../src/i18n/es.js";
import { cardInfo } from "../../src/ui/cardInfo.js";

const { stars } = JSON.parse(
  readFileSync(new URL("../../public/data/stars.json", import.meta.url), "utf-8"),
);
const star = (id) => ({ kind: "star", star: stars.find((s) => s.id === id) });
const body = (id) => ({ kind: "body", id });

/** Tonight at 22:30 in Montevideo. */
const TONIGHT = new Date("2026-12-11T01:30:00Z");
const factsOf = (info) => Object.fromEntries(info.facts.map((f) => [f.label, f.value]));

describe("cardInfo", () => {
  it("describes Canopus", () => {
    const info = cardInfo(star("canopus"), TONIGHT, FING, texts);
    expect(info.title).toBe("Canopus");
    expect(info.subtitle).toBe("Estrella · constelación de Carina");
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

  it("describes Saturn, with its distance and when it sets", () => {
    const info = cardInfo(body("Saturn"), TONIGHT, FING, texts);
    expect(info.title).toBe("Saturno");
    expect(info.subtitle).toBe("Planeta · en Cetus");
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

  it("names a star without a proper name", () => {
    const unnamed = stars.find((s) => s.name === null);
    expect(cardInfo({ kind: "star", star: unnamed }, TONIGHT, FING, texts).title).toBe(
      "Estrella sin nombre",
    );
  });
});
