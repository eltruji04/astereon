/**
 * Spanish and English: both text files have the same shape (every key in
 * one is in the other, with the same kind of value), so switching languages
 * never leaves a hole; and the first language follows the browser's.
 */
import { describe, expect, it } from "vitest";
import en from "../../src/i18n/en.js";
import es from "../../src/i18n/es.js";
import { LANGUAGE_IDS, chooseLanguage } from "../../src/i18n/index.js";

/** Every path in a text file with what is there: "function/2", "array/12", "string"... */
function shape(value, path = "", out = {}) {
  if (typeof value === "function") out[path] = `function/${value.length}`;
  else if (Array.isArray(value)) {
    out[path] = `array/${value.length}`;
    value.forEach((item, index) => shape(item, `${path}[${index}]`, out));
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) shape(item, path ? `${path}.${key}` : key, out);
  } else out[path] = typeof value;
  return out;
}

describe("the English and Spanish texts", () => {
  // The search's extra constellation names are only in English ("Southern Cross")
  const withoutAliases = (texts) => ({ ...texts, constellationAliases: {} });
  const esShape = shape(withoutAliases(es));
  const enShape = shape(withoutAliases(en));

  it("have the same keys", () => {
    expect(Object.keys(enShape).sort()).toEqual(Object.keys(esShape).sort());
  });

  it("have the same kind of value under each key (and functions take the same arguments)", () => {
    const different = Object.keys(esShape).filter((path) => enShape[path] !== esShape[path]);
    expect(different).toEqual([]);
  });

  it("say which language they are", () => {
    expect(es.lang).toBe("es");
    expect(en.lang).toBe("en");
    expect(en.pick({ es: "Sirio", en: "Sirius" })).toBe("Sirius");
    expect(en.locale).toMatch(/^en/);
  });

  it("write numbers each in its own way", () => {
    expect(es.formatNumber(4.25, 1)).toBe("4,3");
    expect(en.formatNumber(4.25, 1)).toBe("4.3");
    expect(en.formatNumber(1637, 0)).toBe("1,637");
  });

  it("name every constellation", () => {
    expect(Object.keys(en.constellations).sort()).toEqual(Object.keys(es.constellations).sort());
    expect(en.constellationName("Cru")).toBe("Crux");
    expect(es.constellationName("Cru")).toBe("Cruz del Sur");
    for (const id of Object.keys(en.constellationAliases)) expect(en.constellations[id], id).toBeDefined();
  });

  it("put the English words in English order", () => {
    expect(en.card.star.kindColor("giant", "orange")).toBe("orange giant");
    expect(en.card.star.whatIs("orange giant", "K5 III")).toBe("It is an orange giant (type K5 III).");
    expect(en.card.star.whatIs("yellow dwarf", null)).toBe("It is a yellow dwarf.");
    expect(en.tours.brightestRank(2, "0.5")).toMatch(/^The 2nd brightest/);
    expect(en.tours.brightestRank(3, "0.5")).toMatch(/^The 3rd brightest/);
    expect(en.tours.brightestRank(11, "0.5")).toMatch(/^The 11th brightest/);
    expect(en.events.solarEclipse(en.events.solarKinds.partial)).toBe("Partial solar eclipse");
  });

  it("have no Spanish left in the English file's words", () => {
    const words = Object.entries(enShape)
      .filter(([, kind]) => kind === "string")
      .map(([path]) => path.split(/[.[\]]+/).reduce((value, key) => (key === "" ? value : value[key]), en));
    // Spanish names that stay on purpose: the language's own name, places and aliases for the search
    const allowed = /Español|Parque Rodó|Estación|estación|Telescopio/;
    const spanish = words.filter((text) => /[áéíóúñ¿¡]/.test(text) && !allowed.test(text));
    expect(spanish).toEqual([]);
  });
});

describe("chooseLanguage", () => {
  it("knows the two languages", () => {
    expect(LANGUAGE_IDS).toEqual(["es", "en"]);
  });

  it("keeps the language chosen before", () => {
    expect(chooseLanguage("en", ["es-UY"])).toBe("en");
    expect(chooseLanguage("es", ["en-US"])).toBe("es");
  });

  it("the first time, follows the browser: Spanish if it is in Spanish, English otherwise", () => {
    expect(chooseLanguage(null, ["es-UY", "en"])).toBe("es");
    expect(chooseLanguage(null, ["es"])).toBe("es");
    expect(chooseLanguage(null, ["ES-ar"])).toBe("es");
    expect(chooseLanguage(null, ["en-GB", "es"])).toBe("en");
    expect(chooseLanguage(null, ["pt-BR"])).toBe("en");
    expect(chooseLanguage(null, [])).toBe("en");
  });

  it("ignores a saved value it does not know", () => {
    expect(chooseLanguage("fr", ["es-UY"])).toBe("es");
  });
});
