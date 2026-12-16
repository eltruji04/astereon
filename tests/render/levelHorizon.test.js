import { describe, expect, it } from "vitest";
import { levelHorizon } from "../../src/render/horizon.js";
import { fitView } from "../../src/render/projection.js";

const size = { width: 320, height: 640 };

describe("levelHorizon: looking exactly at the horizon (found with the tours, step 46)", () => {
  it("is a straight line through the middle, with the ground below it", () => {
    const frame = fitView(size, { azDeg: 287, altDeg: 0, fovDeg: 70 });
    const level = levelHorizon(size, frame);
    expect(level).not.toBeNull();
    // A flat line at the screen's middle height
    expect(level.from.y).toBeCloseTo(size.height / 2, 6);
    expect(level.to.y).toBeCloseTo(size.height / 2, 6);
    // The ground polygon is below it and covers the whole bottom half
    const ys = level.below.map((p) => p.y);
    expect(Math.min(...ys)).toBeCloseTo(size.height / 2, 6);
    expect(Math.max(...ys)).toBeGreaterThan(size.height);
  });

  it("follows the phone's roll (step 44)", () => {
    const frame = fitView(size, { azDeg: 90, altDeg: 0, fovDeg: 70, rollDeg: 20 });
    const { from, to } = levelHorizon(size, frame);
    expect(Math.abs(Math.atan2(to.y - from.y, to.x - from.x) * (180 / Math.PI))).toBeCloseTo(20, 4);
  });

  it("is not used for any other view altitude", () => {
    expect(levelHorizon(size, fitView(size, { azDeg: 90, altDeg: 0.5, fovDeg: 70 }))).toBeNull();
    expect(levelHorizon(size, fitView(size, { azDeg: 90, altDeg: -10, fovDeg: 70 }))).toBeNull();
  });
});
