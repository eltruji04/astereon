import { describe, expect, it } from "vitest";
import {
  BAR_SPAN_MS,
  barPosition,
  currentTime,
  dragBar,
  liveState,
  pickTime,
  shiftDays,
  shiftMinutes,
} from "../../../src/ui/time/timeState.js";

const NOW = new Date("2026-12-11T01:30:00Z");
const LATER = new Date("2026-12-11T01:45:00Z");
const night = { sunrise: new Date("2026-12-11T08:24:00Z") };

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

describe("bar centered on the moment shown", () => {
  it("shows 12 hours, with the moment shown in the middle", () => {
    expect(BAR_SPAN_MS).toBe(12 * 3_600_000);
    expect(barPosition(NOW, NOW)).toBe(0.5);
    expect(barPosition(new Date("2026-12-11T07:30:00Z"), NOW)).toBe(1); // 6 h later: right edge
    expect(barPosition(new Date("2026-12-10T19:30:00Z"), NOW)).toBe(0); // 6 h earlier: left edge
    expect(barPosition(night.sunrise, NOW)).toBeGreaterThan(1); // 08:24 UT, outside
  });

  it("dragging to the left brings later hours to the center", () => {
    // A quarter of the bar is 3 hours
    const later = dragBar(pickTime(NOW), -100, 400);
    expect(later.live).toBe(false);
    expect(later.time).toEqual(new Date("2026-12-11T04:30:00Z"));
    expect(dragBar(pickTime(NOW), 100, 400).time).toEqual(new Date("2026-12-10T22:30:00Z"));
  });

  it("starts from the clock when following it", () => {
    expect(dragBar(liveState(), -100, 400, NOW).time).toEqual(new Date("2026-12-11T04:30:00Z"));
  });
});
