import { describe, expect, it } from "vitest";
import { fitView } from "../../src/render/projection.js";
import { anyReferenceLine, placeAlongLine, screenRuns } from "../../src/render/referenceLines.js";
import { meridian } from "../../src/astro/referenceLines.js";

const size = { width: 375, height: 700 };

describe("screenRuns (step 43)", () => {
  it("draws the meridian looking north as one line down the middle of the screen", () => {
    const frame = fitView(size, { azDeg: 0, altDeg: 30, fovDeg: 100 });
    const runs = screenRuns(frame, meridian(), size);
    const onScreen = runs.flat().filter((p) => p.y > 0 && p.y < size.height);
    expect(onScreen.length).toBeGreaterThan(10);
    for (const point of onScreen) expect(point.x).toBeCloseTo(size.width / 2, 6);
  });

  it("breaks the line where it goes behind the viewer", () => {
    const frame = fitView(size, { azDeg: 90, altDeg: 0, fovDeg: 100 });
    // Every point of a horizon circle, the one straight behind (azimuth 270°) included
    const points = Array.from({ length: 361 }, (_, azDeg) => ({ altDeg: 0, azDeg }));
    const runs = screenRuns(frame, points, size);
    expect(runs.length).toBeGreaterThanOrEqual(2);
    for (const run of runs) {
      for (let i = 1; i < run.length; i++) {
        expect(Math.hypot(run[i].x - run[i - 1].x, run[i].y - run[i - 1].y)).toBeLessThan(size.height * 1.5);
      }
    }
  });

  it("marks the points the landscape hides", () => {
    const frame = fitView(size, { azDeg: 0, altDeg: 30, fovDeg: 100 });
    const runs = screenRuns(frame, meridian(), size, (altDeg) => altDeg < 10);
    const points = runs.flat();
    expect(points.some((p) => p.hidden)).toBe(true);
    expect(points.some((p) => !p.hidden)).toBe(true);
  });
});

describe("placeAlongLine (step 43)", () => {
  const horizontal = [Array.from({ length: 37 }, (_, i) => ({ x: i * 10, y: 300, hidden: false }))];

  it("writes the name in the middle of the visible part, turned with the line", () => {
    const spot = placeAlongLine(horizontal, 100, 12, size, []);
    expect(spot.x).toBeCloseTo(180, 0);
    expect(spot.angle).toBeCloseTo(0, 6);
    expect(spot.y).toBeLessThan(300); // just above the line
  });

  it("moves away from what is already written, and never onto hidden stretches", () => {
    const taken = [{ x: 120, y: 280, w: 120, h: 30 }];
    const spot = placeAlongLine(horizontal, 100, 12, size, taken);
    expect(spot).not.toBeNull();
    expect(spot.box.x + spot.box.w <= 120 || spot.box.x >= 240).toBe(true);
    const allHidden = [horizontal[0].map((p) => ({ ...p, hidden: true }))];
    expect(placeAlongLine(allHidden, 100, 12, size, [])).toBeNull();
  });

  it("writes it just below the line when the place above is taken", () => {
    const aboveTaken = [{ x: 0, y: 280, w: 375, h: 19 }];
    const spot = placeAlongLine(horizontal, 100, 12, size, aboveTaken);
    expect(spot.y).toBeGreaterThan(300);
    expect(spot.box.y).toBeGreaterThanOrEqual(299);
  });

  it("never writes upside down", () => {
    const backwards = [horizontal[0].slice().reverse()];
    expect(Math.abs(placeAlongLine(backwards, 100, 12, size, []).angle)).toBeLessThanOrEqual(Math.PI / 2);
  });
});

describe("anyReferenceLine", () => {
  it("is on when any of the four lines is", () => {
    expect(anyReferenceLine({ equator: false, ecliptic: false, meridian: false, altAzGrid: false })).toBe(false);
    expect(anyReferenceLine({ equator: false, ecliptic: true, meridian: false, altAzGrid: false })).toBe(true);
  });
});
