import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import texts from "../../src/i18n/es.js";
import { BODY_IDS } from "../../src/astro/solarSystem.js";
import { MAX_RESULTS, buildSearchIndex, matchRank, normalize, searchObjects } from "../../src/ui/search.js";

const { stars } = JSON.parse(readFileSync(new URL("../../public/data/stars.json", import.meta.url), "utf-8"));
const index = buildSearchIndex(stars, BODY_IDS.map((id) => ({ id })), texts);
const names = (query) => searchObjects(index, query).map((entry) => entry.name);

describe("normalize", () => {
  it("ignores case and accents", () => {
    expect(normalize("  Júpiter ")).toBe("jupiter");
    expect(normalize("ÁCRUX")).toBe("acrux");
  });
});

describe("matchRank", () => {
  it("prefers the whole name, then its start, then the start of a word", () => {
    expect(matchRank("sirio", "sirio")).toBe(0);
    expect(matchRank("sirio", "sir")).toBe(1);
    expect(matchRank("rigil kentaurus", "kent")).toBe(2);
    expect(matchRank("betelgeuse", "geu")).toBe(3);
    expect(matchRank("sirio", "vega")).toBeNull();
  });
});

describe("searchObjects", () => {
  it("indexes the Sun, the Moon, the planets and every named star", () => {
    const named = stars.filter((star) => texts.pick(star.name)).length;
    expect(index).toHaveLength(BODY_IDS.length + named);
  });

  it("finds a planet without its accent", () => {
    expect(names("jupiter")[0]).toBe("Júpiter");
  });

  it("finds a star by its Spanish or English name", () => {
    expect(names("sirio")[0]).toBe("Sirio");
    expect(names("Sirius")[0]).toBe("Sirio");
  });

  it("puts names that start with the text before names that only contain it", () => {
    const found = names("ve");
    expect(found[0]).toBe("Venus"); // a body, and its name starts with "ve"
    expect(found).toContain("Vega");
  });

  it("lists bodies first, then the brightest stars, when nothing is typed", () => {
    const found = searchObjects(index, "");
    expect(found).toHaveLength(MAX_RESULTS);
    expect(found.slice(0, BODY_IDS.length).every((entry) => entry.kind === "body")).toBe(true);
    expect(found[BODY_IDS.length].name).toBe("Sirio");
  });

  it("finds nothing for a name that is not there", () => {
    expect(searchObjects(index, "zzzz")).toEqual([]);
  });
});
