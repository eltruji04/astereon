import { describe, expect, it } from "vitest";
import {
  LANDSCAPE_IDS,
  LANDSCAPE_STORAGE_KEY,
  landscapeFile,
  loadLandscapeChoice,
  saveLandscapeChoice,
} from "../../../src/ui/layers/landscapeChoice.js";

/** A pretend localStorage, so the tests do not need a browser. */
function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

describe("landscape choice", () => {
  it("starts with the Parque Rodó, the landscape of v1", () => {
    expect(LANDSCAPE_IDS).toEqual(["fing", "pocitos", "mirador"]);
    expect(loadLandscapeChoice(memoryStorage())).toBe("fing");
  });

  it("remembers Pocitos between visits", () => {
    const storage = memoryStorage();
    saveLandscapeChoice("pocitos", storage);
    expect(storage.getItem(LANDSCAPE_STORAGE_KEY)).toBe("pocitos");
    expect(loadLandscapeChoice(storage)).toBe("pocitos");
  });

  it("ignores anything unexpected, and works without storage", () => {
    const storage = memoryStorage();
    storage.setItem(LANDSCAPE_STORAGE_KEY, "carrasco");
    expect(loadLandscapeChoice(storage)).toBe("fing");
    const broken = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(loadLandscapeChoice(broken)).toBe("fing");
    expect(() => saveLandscapeChoice("pocitos", broken)).not.toThrow();
  });

  it("names the data file of each one", () => {
    expect(landscapeFile("pocitos")).toBe("landscape-pocitos.json");
  });
});
