import { describe, expect, it } from "vitest";
import { zonedDate } from "../../../src/ui/date/dateChoice.js";
import { NEARBY_DAYS, historyFor } from "../../../src/ui/date/dayHistory.js";

const MVD = "America/Montevideo";
const ITEMS = [
  { date: "1801-01-01", title: "Ceres" },
  { date: "1958-02-01", title: "Explorer 1" },
  { date: "1969-07-16", title: "Despega el Apolo 11" },
  { date: "1969-07-20", title: "Apolo 11 llega a la Luna" },
  { date: "1976-07-20", title: "Viking 1" },
  { date: "1962-12-14", title: "Mariner 2" },
  { date: "2009-12-14", title: "WISE" },
  { date: "1758-12-25", title: "Halley" },
];
const at = (year, month, day, hour = 21) => zonedDate({ year, month, day, hour, minute: 0 }, MVD);
const titles = (list) => list.map((item) => item.title ?? item.item.title);

describe("historyFor", () => {
  it("separates that very day from the same day of other years", () => {
    const result = historyFor(ITEMS, at(1969, 7, 20), MVD);
    expect(titles(result.exact)).toEqual(["Apolo 11 llega a la Luna"]);
    expect(titles(result.sameDay)).toEqual(["Viking 1"]);
    expect(result.nearby).toEqual([]);
  });

  it("lists the same day of every year, oldest first", () => {
    expect(titles(historyFor(ITEMS, at(2026, 12, 14), MVD).sameDay)).toEqual(["Mariner 2", "WISE"]);
  });

  it("uses the day on the place's clocks", () => {
    // 01:30 of the 21st in UTC is still the 20th in Montevideo
    expect(titles(historyFor(ITEMS, new Date("1969-07-21T01:30:00Z"), MVD).exact)).toEqual([
      "Apolo 11 llega a la Luna",
    ]);
  });

  it("looks a few days around when nothing happened that day, across the new year too", () => {
    const result = historyFor(ITEMS, at(2026, 12, 29), MVD);
    expect(result.exact).toEqual([]);
    expect(result.sameDay).toEqual([]);
    expect(result.nearby.map(({ item, days }) => [item.title, days])).toEqual([
      ["Ceres", 3],
      ["Halley", -4],
    ]);
    expect(result.nearby.every(({ days }) => Math.abs(days) <= NEARBY_DAYS)).toBe(true);
  });

  it("finds nothing when nothing is close", () => {
    expect(historyFor(ITEMS, at(2026, 10, 1), MVD)).toEqual({ exact: [], sameDay: [], nearby: [] });
  });
});
