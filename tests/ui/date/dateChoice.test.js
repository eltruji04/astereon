import { describe, expect, it } from "vitest";
import {
  DATE_LIMITS,
  clampYear,
  daysInMonth,
  isoDay,
  shiftYears,
  zonedDate,
  zonedDayStart,
  zonedParts,
} from "../../../src/ui/date/dateChoice.js";

const MVD = "America/Montevideo";

describe("zonedDate and zonedParts", () => {
  it("reads a Montevideo date and time as the right moment", () => {
    // Montevideo was UTC−3 in 1969: 20:30 there is 23:30 UTC
    expect(zonedDate({ year: 1969, month: 7, day: 20, hour: 20, minute: 30 }, MVD).toISOString()).toBe(
      "1969-07-20T23:30:00.000Z",
    );
  });

  it("follows summer time where there is one", () => {
    expect(zonedDate({ year: 2024, month: 7, day: 1, hour: 12, minute: 0 }, "Europe/Madrid").toISOString()).toBe(
      "2024-07-01T10:00:00.000Z",
    );
    expect(zonedDate({ year: 2024, month: 1, day: 1, hour: 12, minute: 0 }, "Europe/Madrid").toISOString()).toBe(
      "2024-01-01T11:00:00.000Z",
    );
  });

  it("goes back and forth for old and far dates too", () => {
    for (const parts of [
      { year: 1600, month: 1, day: 1, hour: 0, minute: 0 },
      { year: 1610, month: 1, day: 7, hour: 21, minute: 15 },
      { year: 1900, month: 3, day: 5, hour: 4, minute: 59 },
      { year: 2400, month: 12, day: 31, hour: 23, minute: 59 },
    ]) {
      const back = zonedParts(zonedDate(parts, MVD), MVD);
      expect({ ...back, second: undefined }).toEqual({ ...parts, second: undefined });
    }
  });
});

describe("zonedDayStart", () => {
  it("is midnight on the place's clocks", () => {
    const start = zonedDayStart(new Date("1969-07-21T02:56:00Z"), MVD); // 23:56 of the 20th in Montevideo
    expect(start.toISOString()).toBe("1969-07-20T03:00:00.000Z");
  });
});

describe("daysInMonth", () => {
  it("knows leap years", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2023, 2)).toBe(28);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(1969, 7)).toBe(31);
    expect(daysInMonth(1969, 4)).toBe(30);
  });
});

describe("shiftYears", () => {
  it("keeps the day and time", () => {
    const date = zonedDate({ year: 2026, month: 12, day: 14, hour: 21, minute: 0 }, MVD);
    expect(zonedParts(shiftYears(date, -100, MVD), MVD)).toMatchObject({
      year: 1926,
      month: 12,
      day: 14,
      hour: 21,
      minute: 0,
    });
  });

  it("turns a 29th of February into the 28th when needed", () => {
    const date = zonedDate({ year: 2024, month: 2, day: 29, hour: 10, minute: 0 }, MVD);
    expect(zonedParts(shiftYears(date, -1, MVD), MVD)).toMatchObject({ year: 2023, month: 2, day: 28 });
  });
});

describe("clampYear and isoDay", () => {
  it("keeps years inside the limits", () => {
    expect(clampYear(1200)).toBe(DATE_LIMITS.minYear);
    expect(clampYear(9999)).toBe(DATE_LIMITS.maxYear);
    expect(clampYear("1969")).toBe(1969);
    expect(clampYear("abc")).toBeNull();
  });

  it("writes the day as in history.json", () => {
    expect(isoDay(new Date("1969-07-21T02:56:00Z"), MVD)).toBe("1969-07-20");
    expect(isoDay(zonedDate({ year: 1610, month: 1, day: 7, hour: 22 }, MVD), MVD)).toBe("1610-01-07");
  });
});
