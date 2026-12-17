import { describe, expect, it } from "vitest";
import { fitView } from "../../../src/render/projection.js";
import {
  MAX_ALT_DEG,
  MAX_FOV_DEG,
  MIN_ALT_DEG,
  MIN_FOV_DEG,
  dragView,
  easeInOut,
  flyView,
  horizonViewAltitude,
  viewTowards,
  viewTowardsUncovered,
  initialView,
  zoomView,
} from "../../../src/ui/sky/viewState.js";

const size = { width: 375, height: 812 };
const start = initialView(size);

describe("initialView", () => {
  it("faces east-southeast with the horizon at 82% of the height", () => {
    expect(start.azDeg).toBe(112.5);
    const horizon = fitView(size, start).toScreen(0, start.azDeg);
    expect(horizon.y).toBeCloseTo(0.82 * size.height, 6);
  });

  it("raises the horizon above a panel at the bottom, leaving room for the cardinal points", () => {
    const covered = 140;
    const view = initialView(size, covered);
    const horizon = fitView(size, view).toScreen(0, view.azDeg);
    expect(horizon.y).toBeCloseTo(size.height - covered - 48, 6);
  });

  it("does not lower the horizon when the panel is small", () => {
    const view = initialView(size, 20);
    expect(fitView(size, view).toScreen(0, view.azDeg).y).toBeCloseTo(0.82 * size.height, 6);
  });
});

describe("dragView", () => {
  it("dragging right turns the view left (towards the north-east here)", () => {
    expect(dragView(start, 100, 0, size.width).azDeg).toBeLessThan(start.azDeg);
  });

  it("dragging down looks higher", () => {
    const lower = { ...start, altDeg: 20 };
    expect(dragView(lower, 0, 100, size.width).altDeg).toBeGreaterThan(20);
  });

  it("keeps the star at the view center under the finger", () => {
    // Looking at the horizon, drag 30 px right: the point that was at the
    // center must now be about 30 px to the right of the center.
    const level = { azDeg: 112.5, altDeg: 0, fovDeg: 100 };
    const moved = dragView(level, 30, 0, size.width);
    const p = fitView(size, moved).toScreen(0, 112.5);
    expect(p.x - size.width / 2).toBeCloseTo(30, 0);
  });

  it("wraps the azimuth around north", () => {
    const facingNorth = { ...start, azDeg: 2 };
    const turned = dragView(facingNorth, 100, 0, size.width);
    expect(turned.azDeg).toBeGreaterThan(300);
    expect(turned.azDeg).toBeLessThan(360);
  });

  it("looks from straight down to straight up, and no further", () => {
    expect(MIN_ALT_DEG).toBe(-90);
    expect(MAX_ALT_DEG).toBe(90);
    expect(dragView(start, 0, 100_000, size.width).altDeg).toBe(MAX_ALT_DEG);
    expect(dragView(start, 0, -100_000, size.width).altDeg).toBe(MIN_ALT_DEG);
  });
});

describe("zoomView", () => {
  it("narrows the field when zooming in and widens it when zooming out", () => {
    expect(zoomView(start, 2).fovDeg).toBeCloseTo(start.fovDeg / 2, 10);
    expect(zoomView(start, 0.8).fovDeg).toBeCloseTo(start.fovDeg / 0.8, 10);
  });

  it("stays within the zoom limits", () => {
    expect(zoomView(start, 1000).fovDeg).toBe(MIN_FOV_DEG);
    expect(zoomView(start, 0.001).fovDeg).toBe(MAX_FOV_DEG);
  });

  it("does not move where we look", () => {
    const zoomed = zoomView(start, 1.5);
    expect(zoomed.azDeg).toBe(start.azDeg);
    expect(zoomed.altDeg).toBe(start.altDeg);
  });
});

describe("flying to an object (step 25)", () => {
  const from = { azDeg: 350, altDeg: 20, fovDeg: 100 };

  it("ends centered on the object, keeping the zoom", () => {
    const to = viewTowards(from, { azDeg: 10, altDeg: 45 });
    expect(to).toEqual({ azDeg: 10, altDeg: 45, fovDeg: 100 });
    expect(flyView(from, to, 1)).toEqual(to);
    expect(flyView(from, to, 0)).toEqual(from);
  });

  it("turns the short way round, through north", () => {
    const to = viewTowards(from, { azDeg: 10, altDeg: 20 });
    expect(flyView(from, to, 0.5).azDeg).toBeCloseTo(0, 6);
  });

  it("keeps the horizon low on the screen for an object near it", () => {
    const lowest = horizonViewAltitude(size, 100);
    expect(lowest).toBeCloseTo(start.altDeg, 6);
    expect(viewTowards(from, { azDeg: 180, altDeg: 10 }, lowest).altDeg).toBeCloseTo(lowest, 6);
    expect(viewTowards(from, { azDeg: 180, altDeg: 70 }, lowest).altDeg).toBe(70);
  });

  it("looks straight at an object below the horizon, even far below", () => {
    expect(viewTowards(from, { azDeg: 0, altDeg: -70 }).altDeg).toBe(-70);
    expect(viewTowards(from, { azDeg: 0, altDeg: -90 }).altDeg).toBe(-90);
  });

  it("starts and ends slowly", () => {
    expect(easeInOut(0.1)).toBeLessThan(0.1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 6);
    expect(easeInOut(0.9)).toBeGreaterThan(0.9);
  });
});

describe("flying to a tour's stop (step 46)", () => {
  const from = { azDeg: 100, altDeg: 30, fovDeg: 70 };

  it("leaves the object in the middle of what the card does not cover", () => {
    const covered = 330;
    const to = viewTowardsUncovered(from, { azDeg: 80, altDeg: 45 }, size, covered);
    const point = fitView(size, to).toScreen(45, 80);
    expect(point.x).toBeCloseTo(size.width / 2, 6);
    expect(point.y).toBeCloseTo((size.height - covered) / 2, 6);
  });

  it("is the same as viewTowards with nothing covered", () => {
    expect(viewTowardsUncovered(from, { azDeg: 80, altDeg: 45 }, size, 0)).toEqual(viewTowards(from, { azDeg: 80, altDeg: 45 }));
  });

  it("still keeps the horizon above the card for a low object", () => {
    const lowest = horizonViewAltitude(size, 70, 330);
    expect(viewTowardsUncovered(from, { azDeg: 180, altDeg: 5 }, size, 330, lowest).altDeg).toBeCloseTo(lowest, 6);
  });
});
