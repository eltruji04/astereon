import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createSkyContext, starToHorizontal } from "../../src/astro/coordinates.js";
import { nearestCulmination, nightAround } from "../../src/astro/events.js";
import { FING } from "../../src/astro/location.js";
import { PATH_STEP_MS, PLAY_NIGHT_MS, playRange, playTime, samplePath, wholeHours } from "../../src/astro/paths.js";
import { bodyPosition, toObserver } from "../../src/astro/solarSystem.js";

const { stars } = JSON.parse(readFileSync(new URL("../../public/data/stars.json", import.meta.url), "utf-8"));
const canopus = stars.find((s) => s.id === "canopus");
// 13/12/2026, 23:00 in Montevideo
const TONIGHT = new Date("2026-12-14T02:00:00Z");
const night = nightAround(TONIGHT, FING);
const canopusAt = (date) => starToHorizontal(canopus, createSkyContext(date, FING));

describe("samplePath", () => {
  it("has a point every 5 minutes from sunset to sunrise, the last one exactly at sunrise", () => {
    const path = samplePath(canopusAt, night.sunset, night.sunrise);
    expect(path[0].date).toEqual(night.sunset);
    expect(path.at(-1).date).toEqual(night.sunrise);
    expect(path[1].date - path[0].date).toBe(PATH_STEP_MS);
    expect(path).toHaveLength(Math.ceil((night.sunrise - night.sunset) / PATH_STEP_MS) + 1);
  });

  it("puts each point where the object is at that moment", () => {
    const path = samplePath(canopusAt, night.sunset, night.sunrise);
    const point = path[40];
    expect(point).toMatchObject(canopusAt(point.date));
  });

  it("reaches its highest point when the star crosses the meridian", () => {
    // Canopus crosses the meridian during the night: the highest point of
    // the path is within 5 minutes (one step) of it, at the same altitude
    const path = samplePath(canopusAt, night.sunset, night.sunrise);
    const highest = path.reduce((a, b) => (b.altDeg > a.altDeg ? b : a));
    const culmination = nearestCulmination(
      { kind: "star", raHours: canopus.raHours, decDeg: canopus.decDeg },
      TONIGHT,
      FING,
    );
    expect(Math.abs(highest.date - culmination.date)).toBeLessThanOrEqual(PATH_STEP_MS);
    expect(highest.altDeg).toBeCloseTo(culmination.altDeg, 1);
  });

  it("follows a planet too", () => {
    const observer = toObserver(FING);
    const path = samplePath((date) => bodyPosition("Jupiter", date, observer), night.sunset, night.sunrise);
    // Jupiter rises in the east-northeast during this night and is highest at dawn
    expect(path[0].altDeg).toBeLessThan(0);
    expect(path.at(-1).altDeg).toBeGreaterThan(30);
  });
});

describe("wholeHours", () => {
  it("finds the whole hours of Montevideo's clock", () => {
    const hours = wholeHours(night.sunset, night.sunrise, "America/Montevideo");
    // Sunset 19:53, sunrise 05:24: from 20:00 to 05:00
    expect(hours.map((h) => h.hour)).toEqual([20, 21, 22, 23, 0, 1, 2, 3, 4, 5]);
    expect(hours[0].date).toEqual(new Date("2026-12-13T23:00:00Z"));
  });

  it("works where the clock is half an hour off from UTC (India, UTC+5:30)", () => {
    const hours = wholeHours(new Date("2026-12-13T00:00:00Z"), new Date("2026-12-13T03:00:00Z"), "Asia/Kolkata");
    expect(hours.map((h) => h.date.toISOString())).toEqual([
      "2026-12-13T00:30:00.000Z",
      "2026-12-13T01:30:00.000Z",
      "2026-12-13T02:30:00.000Z",
    ]);
    expect(hours.map((h) => h.hour)).toEqual([6, 7, 8]);
  });
});

describe("playRange and playTime", () => {
  it("plays from the moment shown to sunrise at night", () => {
    const range = playRange(TONIGHT, FING);
    expect(range.start).toEqual(TONIGHT);
    expect(range.end).toEqual(night.sunrise);
  });

  it("jumps to sunset by day", () => {
    const afternoon = new Date("2026-12-13T19:00:00Z"); // 16:00
    // (the sunset search stops within a few hundredths of a second)
    expect(Math.abs(playRange(afternoon, FING).start - night.sunset)).toBeLessThan(1000);
  });

  it("goes on to the next night from sunrise", () => {
    const next = nightAround(new Date(+night.sunrise + 3_600_000), FING);
    expect(Math.abs(playRange(night.sunrise, FING).start - next.sunset)).toBeLessThan(1000);
  });

  it("plays the whole night in 20 seconds, at the same speed from any moment, and stops at sunrise", () => {
    const range = playRange(night.sunset, FING);
    expect(playTime(range, PLAY_NIGHT_MS)).toEqual(night.sunrise);
    expect(playTime(range, PLAY_NIGHT_MS / 2) - night.sunset).toBeCloseTo((night.sunrise - night.sunset) / 2, -1);
    expect(playTime(range, 3 * PLAY_NIGHT_MS)).toEqual(night.sunrise);
    expect(playRange(TONIGHT, FING).rate).toBe(range.rate);
  });
});
