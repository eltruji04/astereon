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
    expect(LANDSCAPE_IDS).toEqual(["fing", "mirador"]);
    expect(loadLandscapeChoice(memoryStorage())).toBe("fing");
  });

  it("remembers the Mirador between visits", () => {
    const storage = memoryStorage();
    saveLandscapeChoice("mirador", storage);
    expect(storage.getItem(LANDSCAPE_STORAGE_KEY)).toBe("mirador");
    expect(loadLandscapeChoice(storage)).toBe("mirador");
  });

  it("goes back to the Parque Rodó for someone who had chosen Pocitos (no longer in the app)", () => {
    const storage = memoryStorage();
    storage.setItem(LANDSCAPE_STORAGE_KEY, "pocitos");
    expect(loadLandscapeChoice(storage)).toBe("fing");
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
    expect(() => saveLandscapeChoice("mirador", broken)).not.toThrow();
  });

  it("names the data file of each one", () => {
    expect(landscapeFile("fing")).toBe("landscape-fing.json");
    expect(landscapeFile("mirador")).toBe("landscape-mirador.json");
  });
});
