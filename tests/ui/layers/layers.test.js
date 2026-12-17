import { describe, expect, it } from "vitest";
import {
  LAYER_GROUPS,
  LAYER_IDS,
  MODES,
  MODE_IDS,
  STORAGE_KEY,
  isShown,
  layerOf,
  loadLayers,
  modeOf,
  parseLayers,
  saveLayers,
  withMode,
} from "../../../src/ui/layers/layers.js";

const ALL = {
  names: true,
  planets: true,
  stars: true,
  // Shown by default
  milkyWay: true,
  constellations: true,
  deepsky: true,
  satellites: true,
  // The lines that teach start hidden
  equator: false,
  ecliptic: false,
  meridian: false,
  altAzGrid: false,
  landscape: true,
  skyColor: true,
  // The city's sky starts off
  city: false,
};

/** A pretend localStorage, so the tests do not need a browser. */
function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

describe("parseLayers", () => {
  it("shows every kind of object the first time (nothing saved), without the teaching lines", () => {
    expect(parseLayers(null)).toEqual(ALL);
  });

  it("shows the Milky Way to someone who saved their layers before it existed", () => {
    expect(parseLayers('{"names":true,"stars":true,"deepsky":false}')).toEqual({
      ...ALL,
      deepsky: false,
      milkyWay: true,
    });
  });

  it("keeps what was saved", () => {
    expect(parseLayers('{"names":false,"landscape":false}')).toEqual({ ...ALL, names: false, landscape: false });
  });

  it("shows the constellations to someone who saved their layers before constellations existed", () => {
    expect(parseLayers('{"names":true,"planets":true,"stars":false,"landscape":true}')).toEqual({
      ...ALL,
      stars: false,
    });
  });

  it("hides the teaching lines to someone who saved their layers before, and remembers them once on", () => {
    expect(parseLayers('{"names":true,"stars":false,"skyColor":true}')).toEqual({ ...ALL, stars: false });
    expect(parseLayers('{"ecliptic":true,"altAzGrid":true}')).toEqual({ ...ALL, ecliptic: true, altAzGrid: true });
  });

  it("keeps the city's sky off for someone who saved their layers before, and remembers it once on", () => {
    expect(parseLayers('{"names":true,"milkyWay":true}').city).toBe(false);
    expect(parseLayers('{"city":true}').city).toBe(true);
  });

  it("ignores anything unexpected", () => {
    expect(parseLayers("not json")).toEqual(ALL);
    expect(parseLayers('{"stars":"no","comets":false}')).toEqual(ALL);
  });
});

describe("loadLayers and saveLayers", () => {
  it("remember the choice between visits", () => {
    const storage = memoryStorage();
    saveLayers({ ...ALL, stars: false }, storage);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)).stars).toBe(false);
    expect(loadLayers(storage)).toEqual({ ...ALL, stars: false });
  });

  it("work without storage (for example, private browsing that blocks it)", () => {
    const broken = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(loadLayers(broken)).toEqual(ALL);
    expect(() => saveLayers(ALL, broken)).not.toThrow();
  });
});

describe("isShown", () => {
  it("hides a selected star with the stars layer, and a planet with the planets layer", () => {
    expect(isShown({ kind: "star" }, { ...ALL, stars: false })).toBe(false);
    expect(isShown({ kind: "star" }, { ...ALL, planets: false })).toBe(true);
    expect(isShown({ kind: "body" }, { ...ALL, planets: false })).toBe(false);
    expect(isShown(null, ALL)).toBe(false);
  });

  it("hides a constellation chosen in the search with the constellations layer", () => {
    expect(isShown({ kind: "constellation" }, { ...ALL, constellations: false })).toBe(false);
    expect(isShown({ kind: "constellation" }, { ...ALL, stars: false })).toBe(true);
    expect(layerOf("constellation")).toBe("constellations");
  });

  it("hides a satellite with the satellites layer", () => {
    expect(isShown({ kind: "satellite" }, { ...ALL, satellites: false })).toBe(false);
    expect(isShown({ kind: "satellite" }, { ...ALL, planets: false })).toBe(true);
    expect(layerOf("satellite")).toBe("satellites");
  });
});

describe("LAYER_GROUPS", () => {
  it("puts every layer in exactly one group of the panel", () => {
    const grouped = [...LAYER_GROUPS.sky, ...LAYER_GROUPS.learn, ...LAYER_GROUPS.view];
    expect([...grouped].sort()).toEqual([...LAYER_IDS].sort());
    expect(new Set(grouped).size).toBe(grouped.length);
  });

  it("keeps seven in the sky, and four in the view's row with the night mode", () => {
    expect(LAYER_GROUPS.sky).toHaveLength(7);
    expect(LAYER_GROUPS.sky.indexOf("milkyWay")).toBe(LAYER_GROUPS.sky.indexOf("stars") + 1);
    expect(LAYER_GROUPS.view).toEqual(["landscape", "skyColor", "city"]);
  });

  it("has the four teaching lines in their own group, in one row", () => {
    expect(LAYER_GROUPS.learn).toEqual(["equator", "ecliptic", "meridian", "altAzGrid"]);
  });
});

describe("modes", () => {
  it("says every layer but the city's sky", () => {
    for (const id of MODE_IDS) {
      expect(Object.keys(MODES[id]).sort()).toEqual(LAYER_IDS.filter((layer) => layer !== "city").sort());
    }
  });

  it("calls the default layers Observar, also with the city's sky on", () => {
    expect(modeOf(ALL)).toBe("observe");
    expect(modeOf({ ...ALL, city: true })).toBe("observe");
  });

  it("Simple leaves the Milky Way, the deep sky and the satellites out", () => {
    const simple = withMode(ALL, "simple");
    expect(simple).toEqual({ ...ALL, milkyWay: false, deepsky: false, satellites: false });
    expect(modeOf(simple)).toBe("simple");
  });

  it("Aprender adds the equator, the ecliptic and the meridian, not the grid", () => {
    const learn = withMode(ALL, "learn");
    expect(learn).toEqual({ ...ALL, equator: true, ecliptic: true, meridian: true });
    expect(modeOf(learn)).toBe("learn");
  });

  it("keeps the city's sky as it was", () => {
    expect(withMode({ ...ALL, city: true }, "simple").city).toBe(true);
    expect(withMode({ ...ALL, city: false }, "learn").city).toBe(false);
  });

  it("finds no mode for layers chosen by hand", () => {
    expect(modeOf({ ...ALL, landscape: false })).toBeNull();
    expect(modeOf({ ...ALL, altAzGrid: true })).toBeNull();
  });

  it("goes back to Observar from any mode", () => {
    expect(withMode(withMode(ALL, "learn"), "observe")).toEqual(ALL);
  });
});
