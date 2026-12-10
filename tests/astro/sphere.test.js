import { describe, expect, it } from "vitest";
import { fromVector, stepTowards, toVector } from "../../src/astro/sphere.js";

describe("toVector / fromVector", () => {
  it("round-trips a direction", () => {
    const back = fromVector(toVector({ altDeg: 37, azDeg: 251 }));
    expect(back.altDeg).toBeCloseTo(37, 10);
    expect(back.azDeg).toBeCloseTo(251, 10);
  });

  it("points east along +x and up along +z", () => {
    const east = toVector({ altDeg: 0, azDeg: 90 });
    expect(east[0]).toBeCloseTo(1, 10);
    expect(toVector({ altDeg: 90, azDeg: 0 })[2]).toBeCloseTo(1, 10);
  });
});

describe("stepTowards", () => {
  it("moves along the horizon when both points are on it", () => {
    const p = stepTowards({ altDeg: 0, azDeg: 90 }, { altDeg: 0, azDeg: 180 }, 10);
    expect(p.altDeg).toBeCloseTo(0, 10);
    expect(p.azDeg).toBeCloseTo(100, 10);
  });

  it("goes straight up towards the zenith", () => {
    const p = stepTowards({ altDeg: 20, azDeg: 45 }, { altDeg: 90, azDeg: 0 }, 5);
    expect(p.altDeg).toBeCloseTo(25, 10);
    expect(p.azDeg).toBeCloseTo(45, 10);
  });

  it("takes the short way around north", () => {
    const p = stepTowards({ altDeg: 0, azDeg: 350 }, { altDeg: 0, azDeg: 20 }, 5);
    expect(p.azDeg).toBeCloseTo(355, 10);
  });

  it("stays put when the two points are the same", () => {
    expect(stepTowards({ altDeg: 10, azDeg: 10 }, { altDeg: 10, azDeg: 10 }, 5)).toEqual({
      altDeg: 10,
      azDeg: 10,
    });
  });
});
