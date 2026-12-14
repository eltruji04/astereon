import { describe, expect, it } from "vitest";
import {
  altitudeForHorizonAt,
  angleForRadius,
  createView,
  fitView,
  project,
  radiusForAngle,
} from "../../src/render/projection.js";

const view = createView({ altDeg: 30, azDeg: 112.5 });

describe("stereographic projection", () => {
  it("puts the view center at (0, 0)", () => {
    const point = project(30, 112.5, view);
    expect(point.x).toBeCloseTo(0, 10);
    expect(point.y).toBeCloseTo(0, 10);
  });

  it("puts things to the right of where we look on the right, higher things up", () => {
    expect(project(30, 140, view).x).toBeGreaterThan(0); // more to the south
    expect(project(30, 80, view).x).toBeLessThan(0); // more to the north
    expect(project(50, 112.5, view).y).toBeGreaterThan(0);
    expect(project(10, 112.5, view).y).toBeLessThan(0);
  });

  it("puts a point 20° above the center at radiusForAngle(20)", () => {
    const point = project(50, 112.5, view);
    expect(point.x).toBeCloseTo(0, 10);
    expect(point.y).toBeCloseTo(radiusForAngle(20), 10);
  });

  it("maps 90° from the center to radius 2, and angleForRadius undoes it", () => {
    expect(radiusForAngle(90)).toBeCloseTo(2, 10);
    expect(angleForRadius(radiusForAngle(37))).toBeCloseTo(37, 10);
  });

  it("keeps the same distance in every direction (circles stay circles)", () => {
    // Four points 25° from the center, in four directions, all at the same radius
    const center = createView({ altDeg: 0, azDeg: 90 });
    const radii = [
      project(25, 90, center),
      project(-25, 90, center),
      project(0, 115, center),
      project(0, 65, center),
    ].map(({ x, y }) => Math.hypot(x, y));
    for (const r of radii) expect(r).toBeCloseTo(radiusForAngle(25), 10);
  });

  it("works when looking straight up", () => {
    const point = project(90, 0, createView({ altDeg: 90, azDeg: 0 }));
    expect(point.x).toBeCloseTo(0, 10);
    expect(point.y).toBeCloseTo(0, 10);
  });

  it("refuses only the point straight behind the viewer", () => {
    expect(project(-30, 292.5, view)).toBeNull();
    expect(project(-20, 292.5, view)).not.toBeNull();
  });
});

describe("fitView", () => {
  const size = { width: 375, height: 812 };
  const altDeg = altitudeForHorizonAt(size, 100, 0.82);
  const frame = fitView(size, { azDeg: 112.5, altDeg, fovDeg: 100 });

  it("leaves the horizon straight ahead at the requested height", () => {
    const p = frame.toScreen(0, 112.5);
    expect(p.x).toBeCloseTo(size.width / 2, 6);
    expect(p.y).toBeCloseTo(0.82 * size.height, 6);
  });

  it("puts the horizon in the middle when asked to, by looking level", () => {
    expect(altitudeForHorizonAt(size, 100, 0.5)).toBeCloseTo(0, 10);
  });

  it("shows the requested field of view across the screen", () => {
    // Looking straight at the horizon, points on the horizon 50° to each
    // side must land exactly on the left and right edges.
    const level = fitView(size, { azDeg: 112.5, altDeg: 0, fovDeg: 100 });
    expect(level.toScreen(0, 112.5 - 50).x).toBeCloseTo(0, 6);
    expect(level.toScreen(0, 112.5 + 50).x).toBeCloseTo(size.width, 6);
  });

  it("puts east on the left and south on the right when looking east-southeast", () => {
    expect(frame.toScreen(0, 90).x).toBeLessThan(frame.toScreen(0, 180).x);
  });
});

describe("roll (step 44: the phone tilted to one side)", () => {
  it("without roll is the same view as before", () => {
    const plain = createView({ altDeg: 30, azDeg: 112.5 });
    const zero = createView({ altDeg: 30, azDeg: 112.5, rollDeg: 0 });
    expect(zero.right).toEqual(plain.right);
    expect(zero.up).toEqual(plain.up);
  });

  it("turns the screen around the direction we look", () => {
    // Right edge a quarter turn up: what is higher in the sky shows to the right
    const turned = createView({ altDeg: 0, azDeg: 0, rollDeg: 90 });
    const higher = project(10, 0, turned);
    expect(higher.x).toBeGreaterThan(0);
    expect(higher.y).toBeCloseTo(0, 10);
    // The center stays the center, and distances do not change
    expect(project(0, 0, turned).x).toBeCloseTo(0, 10);
    expect(Math.hypot(higher.x, higher.y)).toBeCloseTo(radiusForAngle(10), 10);
  });

  it("tilts the horizon the other way on screen", () => {
    // Right edge 20° up: the horizon goes down to the right, by 20°
    const frame = fitView({ width: 400, height: 800 }, { azDeg: 90, altDeg: 0, fovDeg: 60, rollDeg: 20 });
    const left = frame.toScreen(0, 80);
    const right = frame.toScreen(0, 100);
    const slopeDeg = (Math.atan2(right.y - left.y, right.x - left.x) * 180) / Math.PI;
    expect(slopeDeg).toBeCloseTo(20, 0);
  });
});
