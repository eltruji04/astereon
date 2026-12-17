import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "../../../src/i18n/en.js";
import texts from "../../../src/i18n/es.js";
import { BODY_IDS, FAINT_PLANET_IDS } from "../../../src/astro/solarSystem.js";
import { MAX_RESULTS, buildSearchIndex, matchRank, normalize, searchObjects } from "../../../src/ui/search/search.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf-8"));
const { stars } = read("../../../public/data/stars.json");
const { constellations } = read("../../../public/data/constellations.json");
const { objects: deepSky } = read("../../../public/data/deepsky.json");
const index = buildSearchIndex(
  stars,
  BODY_IDS.map((id) => ({ id })),
  texts,
  constellations,
  deepSky,
);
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
  it("indexes the Sun, the Moon, the planets, every star, the 88 constellations and the deep sky", () => {
    expect(index).toHaveLength(BODY_IDS.length + stars.length + 88 + deepSky.length);
  });

  it("finds a star by its catalog name, written in several ways", () => {
    for (const query of ["beta hydri", "Bet Hyi", "β Hyi", "hr 98", "hip 2021"]) {
      expect(searchObjects(index, query)[0], query).toMatchObject({ kind: "star", id: "hip-2021", name: "Beta Hydri" });
    }
    expect(searchObjects(index, "29 ori")[0].name).toBe("29 Orionis");
    expect(searchObjects(index, "HR 3803")[0].id).toBe("hip-46701");
    expect(searchObjects(index, "gamma velorum")[0].name).toBe("Gamma² Velorum");
  });

  it("finds a named star by its catalog name too", () => {
    expect(searchObjects(index, "alfa centauri")[0].name).toBe("Rigil Kentaurus");
    expect(searchObjects(index, "alfa carinae")[0].name).toBe("Canopus");
  });

  it("works before the constellations load", () => {
    const early = buildSearchIndex(
      stars,
      BODY_IDS.map((id) => ({ id })),
      texts,
    );
    expect(early.some((entry) => entry.kind === "constellation")).toBe(false);
  });

  it("finds a constellation by its Spanish name, without accents or article", () => {
    const [cross] = searchObjects(index, "cruz del sur");
    expect(cross).toMatchObject({ kind: "constellation", id: "Cru", name: "Cruz del Sur" });
    expect(names("orion")[0]).toBe("Orión");
    expect(names("escorpio")[0]).toBe("Escorpio");
  });

  it("finds a constellation by its Latin name", () => {
    expect(searchObjects(index, "Crux")[0].id).toBe("Cru"); // before the star Ácrux
    expect(searchObjects(index, "scorpius")[0].id).toBe("Sco");
    expect(searchObjects(index, "Canis Major")[0].id).toBe("CMa");
  });

  it("keeps the constellation's center, where the view flies to", () => {
    const [cross] = searchObjects(index, "cruz");
    expect(cross.constellation.center).toEqual([expect.any(Number), expect.any(Number)]);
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
    // Uranus and Neptune need binoculars: they come after the brightest stars
    const nakedEye = BODY_IDS.filter((id) => !FAINT_PLANET_IDS.includes(id));
    expect(found.slice(0, nakedEye.length).map((entry) => entry.id)).toEqual(nakedEye);
    expect(found[nakedEye.length].name).toBe("Sirio");
    expect(names("ura")[0]).toBe("Urano");
    expect(names("neptune")[0]).toBe("Neptuno");
  });

  it("finds nothing for a name that is not there", () => {
    expect(searchObjects(index, "zzzz")).toEqual([]);
  });
});

describe("searching the deep sky", () => {
  const first = (query) => searchObjects(index, query)[0];

  it("finds an object by its Spanish or English name", () => {
    expect(first("laguna")).toMatchObject({ kind: "deepsky", id: "lagoon-nebula", name: "Nebulosa de la Laguna" });
    expect(first("Lagoon Nebula").id).toBe("lagoon-nebula");
    expect(first("andromeda galaxy").id).toBe("andromeda-galaxy");
  });

  it("finds an object by its catalog number, with or without the space", () => {
    expect(first("M42").id).toBe("orion-nebula");
    expect(first("NGC 6523").id).toBe("lagoon-nebula");
    expect(first("ngc6523").id).toBe("lagoon-nebula");
    expect(first("IC 2602").id).toBe("southern-pleiades");
  });

  it("lists both Pleiades, the northern ones first", () => {
    expect(names("pleyades").slice(0, 2)).toEqual(["Pléyades", "Pléyades del Sur"]);
  });

  it("keeps the constellation first when it has the same name (Andrómeda)", () => {
    const found = searchObjects(index, "andromeda");
    expect(found[0]).toMatchObject({ kind: "constellation", id: "And" });
    expect(found.some((entry) => entry.id === "andromeda-galaxy")).toBe(true);
  });
});

describe("satellites in the search", () => {
  const { satellites } = read("../../../public/data/satellites.json");
  const withSatellites = buildSearchIndex(
    stars,
    BODY_IDS.map((id) => ({ id })),
    texts,
    constellations,
    deepSky,
    satellites,
  );
  const first = (query) => searchObjects(withSatellites, query)[0];

  it("finds each one by its name, short name or English name", () => {
    expect(first("ISS")).toMatchObject({ kind: "satellite", id: "iss", name: "Estación Espacial Internacional" });
    expect(first("estacion espacial internacional").id).toBe("iss");
    expect(first("International Space Station").id).toBe("iss");
    expect(first("tiangong").id).toBe("tiangong");
    expect(first("estación china").id).toBe("tiangong");
    expect(first("hubble").id).toBe("hubble");
    expect(first("HST").id).toBe("hubble");
  });

  it("lists both space stations for 'estación'", () => {
    const ids = searchObjects(withSatellites, "estacion").map((entry) => entry.id);
    expect(ids).toEqual(expect.arrayContaining(["iss", "tiangong"]));
  });
});

describe("the search in English", () => {
  const indexEn = buildSearchIndex(
    stars,
    BODY_IDS.map((id) => ({ id })),
    en,
    constellations,
    deepSky,
  );
  const namesEn = (query) => searchObjects(indexEn, query).map((entry) => entry.name);

  it("finds the bodies, stars and deep sky by their English names", () => {
    expect(namesEn("jupiter")[0]).toBe("Jupiter");
    expect(namesEn("sirius")[0]).toBe("Sirius");
    expect(namesEn("orion nebula")[0]).toBe("Orion Nebula");
  });

  it("finds a constellation by its Latin name and by its common English name", () => {
    expect(namesEn("crux")[0]).toBe("Crux");
    expect(namesEn("southern cross")[0]).toBe("Crux");
    expect(namesEn("big dipper")[0]).toBe("Ursa Major");
  });

  it("still finds stars by their Spanish names", () => {
    expect(namesEn("sirio")[0]).toBe("Sirius");
  });
});
