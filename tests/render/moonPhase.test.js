import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import { solarSystemPositions } from "../../src/astro/solarSystem.js";
import { brightLimbAngle, terminatorSemiAxis } from "../../src/render/moonPhase.js";
import { fitView } from "../../src/render/projection.js";

const size = { width: 375, height: 812 };

describe("terminatorSemiAxis", () => {
  it("is the full radius at new and full Moon, and zero at the quarters", () => {
    expect(terminatorSemiAxis(10, 0)).toBe(10);
    expect(terminatorSemiAxis(10, 1)).toBe(10);
    expect(terminatorSemiAxis(10, 0.5)).toBe(0);
    expect(terminatorSemiAxis(10, 0.25)).toBe(5);
  });
});

describe("brightLimbAngle", () => {
  it("points right when the Sun is to the right on the screen", () => {
    const frame = fitView(size, { azDeg: 90, altDeg: 0, fovDeg: 100 });
    const angle = brightLimbAngle(frame, { altDeg: 0, azDeg: 90 }, { altDeg: 0, azDeg: 120 });
    expect(angle).toBeCloseTo(0, 6);
  });

  it("points down when the Sun is straight below the Moon", () => {
    const frame = fitView(size, { azDeg: 270, altDeg: 20, fovDeg: 100 });
    const angle = brightLimbAngle(frame, { altDeg: 20, azDeg: 270 }, { altDeg: -10, azDeg: 270 });
    expect(angle).toBeCloseTo(Math.PI / 2, 6); // canvas y grows downwards
  });

  it("lights the waxing Moon from the left, seen from Montevideo (a 'C')", () => {
    // 2026-08-20 at 18:00 in Montevideo: waxing Moon (57.5% lit per JPL
    // Horizons) high in the north-east, Sun setting in the west.
    const bodies = solarSystemPositions(new Date("2026-08-20T21:00:00Z"), FING);
    const moon = bodies.find((b) => b.id === "Moon");
    const sun = bodies.find((b) => b.id === "Sun");
    const frame = fitView(size, { azDeg: moon.azDeg, altDeg: 45, fovDeg: 100 });

    const angle = brightLimbAngle(frame, moon, sun);
    expect(Math.cos(angle)).toBeLessThan(0); // the light comes from the left
  });
});
