import { describe, expect, it } from "vitest";
import { nightAround } from "../../../src/astro/events.js";
import { FING } from "../../../src/astro/location.js";
import { TONIGHT_STORAGE_KEY, isNewNight, markNightSeen } from "../../../src/ui/tonight/tonightSeen.js";

/** A pretend localStorage, so the tests do not need a browser. */
function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

describe("tonight's screen opens once a night (step 32)", () => {
  it("opens the first time, not again the same night", () => {
    const storage = memoryStorage();
    const { sunset } = nightAround(new Date("2026-12-11T13:00:00Z"), FING);
    expect(isNewNight(sunset, storage)).toBe(true);
    markNightSeen(sunset, storage);
    expect(storage.getItem(TONIGHT_STORAGE_KEY)).not.toBeNull();
    expect(isNewNight(sunset, storage)).toBe(false);
  });

  it("knows it is the same night at noon and at midnight, and a new one the next day", () => {
    const storage = memoryStorage();
    const noon = nightAround(new Date("2026-12-11T15:00:00Z"), FING).sunset;
    markNightSeen(noon, storage);
    // The same sunset found from another moment differs by a fraction of a second
    const midnight = nightAround(new Date("2026-12-12T03:00:00Z"), FING).sunset;
    expect(isNewNight(midnight, storage)).toBe(false);
    const nextDay = nightAround(new Date("2026-12-12T15:00:00Z"), FING).sunset;
    expect(isNewNight(nextDay, storage)).toBe(true);
  });

  it("opens every time if the storage is blocked", () => {
    const broken = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    const { sunset } = nightAround(new Date("2026-12-11T13:00:00Z"), FING);
    expect(() => markNightSeen(sunset, broken)).not.toThrow();
    expect(isNewNight(sunset, broken)).toBe(true);
  });
});
