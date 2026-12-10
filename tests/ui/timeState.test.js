import { describe, expect, it } from "vitest";
import {
  currentTime,
  liveState,
  nightFraction,
  pickTime,
  shiftDays,
  shiftMinutes,
  timeAtFraction,
} from "../../src/ui/timeState.js";

const NOW = new Date("2026-12-11T01:30:00Z");
const LATER = new Date("2026-12-11T01:45:00Z");
const night = { sunset: new Date("2026-12-10T22:53:00Z"), sunrise: new Date("2026-12-11T08:24:00Z") };

describe("time state", () => {
  it("follows the clock while live", () => {
    const state = liveState(NOW);
    expect(currentTime(state, LATER)).toEqual(LATER);
  });

  it("stays at the chosen moment otherwise", () => {
    const state = pickTime(NOW);
    expect(currentTime(state, LATER)).toEqual(NOW);
  });

  it("moves whole days from the moment shown, and stops following the clock", () => {
    const tomorrow = shiftDays(liveState(), 1, NOW);
    expect(tomorrow.live).toBe(false);
    expect(tomorrow.time).toEqual(new Date("2026-12-12T01:30:00Z"));
    expect(shiftDays(tomorrow, -2).time).toEqual(new Date("2026-12-10T01:30:00Z"));
  });

  it("moves minutes", () => {
    expect(shiftMinutes(pickTime(NOW), 10).time).toEqual(new Date("2026-12-11T01:40:00Z"));
  });
});

describe("slider position along the night", () => {
  it("goes from 0 at sunset to 1 at sunrise", () => {
    expect(nightFraction(night.sunset, night)).toBe(0);
    expect(nightFraction(night.sunrise, night)).toBe(1);
    expect(nightFraction(new Date("2026-12-11T03:38:30Z"), night)).toBeCloseTo(0.5, 3);
  });

  it("stays inside the night", () => {
    expect(nightFraction(new Date("2026-12-10T12:00:00Z"), night)).toBe(0);
    expect(nightFraction(new Date("2026-12-11T12:00:00Z"), night)).toBe(1);
  });

  it("turns a position back into a moment, avoiding the very ends", () => {
    expect(timeAtFraction(0.5, night)).toEqual(new Date("2026-12-11T03:38:30Z"));
    expect(+timeAtFraction(1, night)).toBeLessThan(+night.sunrise);
    expect(+timeAtFraction(0, night)).toBeGreaterThan(+night.sunset);
  });
});
