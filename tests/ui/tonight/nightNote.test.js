/**
 * The night's note: the app's own rules for a verdict that mixes
 * clouds, the Moon and the dark hours. Checked with made-up nights and with
 * a real Open-Meteo answer (tests/fixtures/open-meteo-2026-12-11.json).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FING } from "../../../src/astro/location.js";
import { tonightSky } from "../../../src/astro/tonightSky.js";
import texts from "../../../src/i18n/es.js";
import { parseForecast } from "../../../src/services/weather.js";
import { nightNote } from "../../../src/ui/tonight/nightNote.js";
import { eventTarget, tonightContent } from "../../../src/ui/tonight/tonightContent.js";

const HOUR_MS = 3_600_000;
const T0 = Date.parse("2026-12-11T00:30:00Z"); // full darkness starts
const at = (hours) => new Date(T0 + hours * HOUR_MS);

/** A made-up night: 6 dark hours, and the Moon as given. */
function fakeSky({ litPct = 5, up = [], darkUpFraction = 0, rise = null, set = null } = {}) {
  return {
    night: { sunset: at(-2), sunrise: at(8), darkFrom: at(0), darkTo: at(6) },
    moon: { litPct, waxing: true, up, darkUpFraction, rise, set, window: null },
    planets: [],
    events: [],
  };
}

/** A made-up forecast: one cloud cover (and chance of rain) per hour, from 2 hours before darkness. */
function fakeForecast(clouds, rains = []) {
  return {
    fetchedAt: at(-12),
    hours: clouds.map((cloudPct, i) => ({
      time: at(i - 2 + 0.5),
      cloudPct,
      rainPct: rains[i] ?? 0,
      tempC: 20,
      windKmh: 10,
    })),
  };
}
// Indexes 2 to 7 of these lists fall on the dark hours (01:00 to 06:00 UTC; darkness is 00:30 to 06:30)
const DARK_CLEAR = [90, 90, 5, 5, 5, 5, 5, 5, 5, 90];

describe("the verdict", () => {
  it("is 'great' with clear dark hours and no Moon", () => {
    const note = nightNote(fakeSky(), fakeForecast(DARK_CLEAR));
    expect(note.level).toBe("great");
    expect(note.sky).toBe("clear");
    expect(note.clearHours).toBe(note.forecastHours);
    expect(note.dark.hours).toBe(6);
  });

  it("is only 'good' if a bright Moon is up most of the dark hours", () => {
    const sky = fakeSky({ litPct: 80, up: [{ from: at(-2), to: at(8) }], darkUpFraction: 1 });
    const note = nightNote(sky, fakeForecast(DARK_CLEAR));
    expect(note.moonBothers).toBe(true);
    expect(note.moon).toBe("bright");
    expect(note.level).toBe("good");
    // No clear hour with a dark Moon
    expect(note.best).toBeNull();
  });

  it("is 'fair' with a few clear hours and 'poor' with none", () => {
    expect(nightNote(fakeSky(), fakeForecast([90, 90, 80, 20, 80, 80, 80, 80, 80, 80])).level).toBe("fair");
    const poor = nightNote(fakeSky(), fakeForecast([90, 90, 80, 80, 80, 80, 80, 80, 80, 80]));
    expect(poor.level).toBe("poor");
    expect(poor.sky).toBe("overcast");
  });

  it("counts a likely rain as not clear, and warns about it", () => {
    const note = nightNote(fakeSky(), fakeForecast(DARK_CLEAR, [0, 0, 60, 60, 60, 60, 60, 60, 60, 0]));
    expect(note.clearHours).toBe(0);
    expect(note.level).toBe("poor");
    expect(note.rainLikely).toBe(true);
  });

  it("has no verdict without a forecast, but still the Moon and the darkness", () => {
    const note = nightNote(fakeSky(), null);
    expect(note.level).toBeNull();
    expect(note.sky).toBeNull();
    expect(note.moon).toBe("thin");
    expect(note.dark.hours).toBe(6);
  });
});

describe("the best stretch", () => {
  it("is the longest run of clear hours with the Moon down", () => {
    // Clear from 01:00 to 04:00, cloudy at 05:00, clear again at 06:00
    const note = nightNote(fakeSky(), fakeForecast([90, 90, 5, 5, 5, 5, 90, 5, 90, 90]));
    expect(note.best.from).toEqual(at(0)); // never before full darkness
    expect(note.best.to).toEqual(at(4));
  });

  it("skips the hours a half-lit Moon is up", () => {
    const sky = fakeSky({ litPct: 45, up: [{ from: at(-2), to: at(2.6) }], darkUpFraction: 0.45, set: at(2.6) });
    const note = nightNote(sky, fakeForecast(DARK_CLEAR));
    expect(note.moon).toBe("setsEarly");
    expect(note.best.from).toEqual(at(3));
    expect(note.best.to).toEqual(at(6));
  });
});

describe("the line under the verdict", () => {
  const content = (sky, forecast) =>
    tonightContent({ sky, note: nightNote(sky, forecast), forecast, isTonight: true }, texts, FING).best;

  it("says the clear dark hours all have the Moon up, instead of 'no clear dark hours'", () => {
    const sky = fakeSky({ litPct: 98, up: [{ from: at(-3), to: at(9) }], darkUpFraction: 1 });
    expect(content(sky, fakeForecast(DARK_CLEAR))).toBe(
      "Despejado, pero con la Luna arriba en todas las horas oscuras",
    );
  });

  it("says there are no clear dark hours when the clouds cover them", () => {
    expect(content(fakeSky(), fakeForecast(DARK_CLEAR.map(() => 90)))).toBe("Sin horas despejadas y oscuras");
  });
});

describe("with the real night of December 11, 2026", () => {
  // Open-Meteo's answer at 2026-12-11 for the FING: cloudy from 21:00 to 04:00 in Montevideo
  const data = JSON.parse(readFileSync(new URL("../../fixtures/open-meteo-2026-12-11.json", import.meta.url), "utf-8"));
  const forecast = parseForecast(data, Date.parse("2026-12-11T12:00:00Z"));
  const sky = tonightSky(new Date("2026-12-11T13:00:00Z"), FING);
  const note = nightNote(sky, forecast);

  it("averages the dark hours' clouds (51, 48, 58, 67, 94, 73 and 100 %)", () => {
    expect(note.forecastHours).toBe(7);
    expect(note.cloudPct).toBe(70);
    expect(note.sky).toBe("overcast");
    expect(note.clearHours).toBe(0);
    expect(note.level).toBe("poor");
    expect(note.moon).toBe("thin");
  });

  it("is told in one sentence, with Montevideo's times", () => {
    const content = tonightContent({ sky, note, forecast, isTonight: true }, texts, FING);
    expect(content.title).toBe("Esta noche · vie 11 dic");
    expect(content.verdict).toBe("Mala noche para mirar");
    expect(content.note).toBe("Cielo cubierto, Luna muy fina (9 %) y 6 h de oscuridad total (21:38 a 03:38).");
    expect(content.best).toBe("Sin horas despejadas y oscuras");
    // Moon first, then the planets in the order they show up during the night
    expect(content.items.map((item) => item.target?.id)).toEqual([
      "Moon",
      "Saturn",
      "Uranus",
      "Neptune",
      "Jupiter",
      "Mars",
      "Venus",
    ]);
    expect(content.highlights).toContain("con binoculares");
    expect(content.highlights).toContain("se pone a las 22:13");
  });
});

describe("what tapping an event looks toward", () => {
  it("is its object, or nothing for a meteor shower (its radiant)", () => {
    expect(eventTarget({ type: "issPass" })).toEqual({ kind: "satellite", id: "iss" });
    expect(eventTarget({ type: "conjunction", bodies: ["Moon", "Jupiter"] })).toEqual({ kind: "body", id: "Moon" });
    expect(eventTarget({ type: "solarEclipse" })).toEqual({ kind: "body", id: "Sun" });
    expect(eventTarget({ type: "lunarEclipse" })).toEqual({ kind: "body", id: "Moon" });
    expect(eventTarget({ type: "moonPhase" })).toEqual({ kind: "body", id: "Moon" });
    expect(eventTarget({ type: "meteors" })).toBeNull();
  });
});
