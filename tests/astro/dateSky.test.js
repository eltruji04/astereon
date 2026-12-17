import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import { dateSky, nextEclipse } from "../../src/astro/dateSky.js";
import { zonedDate, zonedDayStart } from "../../src/ui/date/dateChoice.js";

const MVD = FING.timeZone;
const at = (year, month, day, hour, minute = 0) => zonedDate({ year, month, day, hour, minute }, MVD);

describe("dateSky", () => {
  it("sums up the night of the Apollo 11 landing seen from Montevideo", () => {
    const date = at(1969, 7, 20, 20, 30);
    const sky = dateSky(date, FING, {}, zonedDayStart(date, MVD));
    // A waxing Moon a third lit, and Jupiter that could be seen
    expect(sky.moon.waxing).toBe(true);
    expect(sky.moon.litPct).toBeGreaterThan(30);
    expect(sky.moon.litPct).toBeLessThan(55);
    expect(sky.planets.map((p) => p.id)).toContain("Jupiter");
  });

  it("adds an eclipse of the Sun seen by day (6 Feb 2027, checked against NASA in skyEvents.test.js)", () => {
    const date = at(2027, 2, 6, 21);
    const withDay = dateSky(date, FING, {}, zonedDayStart(date, MVD));
    expect(withDay.events.some((e) => e.type === "solarEclipse")).toBe(true);
    expect(dateSky(date, FING).events.some((e) => e.type === "solarEclipse")).toBe(false);
  });
});

describe("nextEclipse", () => {
  it("finds the eclipse of 6 Feb 2027 from mid December 2026", () => {
    const eclipse = nextEclipse(new Date("2026-12-14T12:00:00Z"), FING);
    expect(eclipse.type).toBe("solarEclipse");
    expect(eclipse.date.toISOString().slice(0, 10)).toBe("2027-02-06");
  });
});
