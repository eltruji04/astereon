import { describe, expect, it } from "vitest";
import { importantTarget, midpoint, separationDeg } from "../../../src/ui/date/exportTarget.js";

const date = new Date("2027-02-06T15:00:00Z");
const body = (id, altDeg, azDeg, mag = 0, phaseFraction = undefined) => ({ id, altDeg, azDeg, mag, phaseFraction });

describe("separationDeg and midpoint", () => {
  it("measures angles on the sky", () => {
    expect(separationDeg({ altDeg: 0, azDeg: 0 }, { altDeg: 0, azDeg: 90 })).toBeCloseTo(90, 9);
    expect(separationDeg({ altDeg: 90, azDeg: 0 }, { altDeg: 0, azDeg: 200 })).toBeCloseTo(90, 9);
  });

  it("finds the direction halfway, across north too", () => {
    const mid = midpoint({ altDeg: 20, azDeg: 350 }, { altDeg: 20, azDeg: 10 });
    expect(mid.azDeg === 0 || mid.azDeg === 360 ? 0 : mid.azDeg).toBeCloseTo(0, 6);
    expect(mid.altDeg).toBeGreaterThan(20);
  });
});

describe("importantTarget", () => {
  it("prefers an eclipse happening at that moment", () => {
    const events = [
      { type: "solarEclipse", begin: new Date("2027-02-06T14:00:00Z"), end: new Date("2027-02-06T16:30:00Z") },
    ];
    const bodies = [body("Sun", 40, 270, -26.7), body("Moon", 40, 270, -10, 0)];
    expect(importantTarget({ date, bodies, events })).toMatchObject({
      reason: "eclipse",
      ids: ["Sun"],
      altDeg: 40,
      azDeg: 270,
    });
  });

  it("does not choose an eclipse that has ended", () => {
    const events = [
      { type: "solarEclipse", begin: new Date("2027-02-06T10:00:00Z"), end: new Date("2027-02-06T12:00:00Z") },
    ];
    const bodies = [body("Sun", 40, 270, -26.7)];
    expect(importantTarget({ date, bodies, events }).reason).toBe("south");
  });

  it("centers the Moon, between it and a bright planet nearby", () => {
    const bodies = [body("Moon", 37, 294, -10, 0.34), body("Jupiter", 28.5, 293, -2), body("Mars", 78, 24, -1)];
    const target = importantTarget({ date, bodies });
    expect(target.reason).toBe("moon");
    expect(target.ids).toEqual(["Moon", "Jupiter"]);
    expect(target.altDeg).toBeGreaterThan(28.5);
    expect(target.altDeg).toBeLessThan(37);
  });

  it("skips a Moon that is almost new, or too low", () => {
    expect(
      importantTarget({ date, bodies: [body("Moon", 30, 100, -5, 0.01), body("Saturn", 40, 20, 0.8)] }).ids,
    ).toEqual(["Saturn"]);
    expect(
      importantTarget({ date, bodies: [body("Moon", 2, 100, -10, 0.9), body("Saturn", 40, 20, 0.8)] }).ids,
    ).toEqual(["Saturn"]);
  });

  it("takes the brightest planet high enough, never Uranus or Neptune", () => {
    const bodies = [
      body("Saturn", 40, 20, 0.8),
      body("Venus", 8, 250, -4),
      body("Mars", 50, 120, 1.2),
      body("Uranus", 70, 0, 5.7),
    ];
    expect(importantTarget({ date, bodies })).toMatchObject({ reason: "planet", ids: ["Saturn"] });
  });

  it("then a famous constellation high in the sky, then the south", () => {
    const constellations = [
      { id: "Ori", altDeg: 60, azDeg: 0 },
      { id: "Cru", altDeg: 20, azDeg: 170 },
      { id: "Sco", altDeg: 80, azDeg: 90 },
    ];
    expect(importantTarget({ date, bodies: [], constellations })).toMatchObject({
      reason: "constellation",
      ids: ["Ori"],
    });
    expect(importantTarget({ date, bodies: [] })).toEqual({ altDeg: 45, azDeg: 180, reason: "south", ids: [] });
  });
});
