import { describe, expect, it } from "vitest";
import { screenScale } from "../../../src/render/projection.js";
import { TOUCH_RADIUS_PX, pickObject, selectableMagLimit } from "../../../src/ui/sky/picking.js";

const star = (id, x, y, mag, radius = 2) => ({ kind: "star", id, x, y, mag, radius });

describe("selectableMagLimit", () => {
  // Pixels per degree at the view center: screenScale(width, fov) in px/rad × π/180
  const pxPerDeg = (width, fovDeg) => (screenScale(width, fovDeg) * Math.PI) / 180;

  it("allows magnitude 3 on a phone with the default view", () => {
    expect(selectableMagLimit(pxPerDeg(375, 100))).toBeCloseTo(3, 1);
  });

  it("allows about one magnitude more each time the stars get twice as far apart", () => {
    expect(selectableMagLimit(7)).toBeCloseTo(4, 10);
    expect(selectableMagLimit(14)).toBeCloseTo(5, 10);
  });

  it("allows fainter stars on a computer screen, where they are more spread out", () => {
    expect(selectableMagLimit(pxPerDeg(1440, 100))).toBeGreaterThan(4.5);
  });

  it("stays between 3 and 6", () => {
    expect(selectableMagLimit(1)).toBe(3);
    expect(selectableMagLimit(500)).toBe(6);
  });
});

describe("pickObject", () => {
  it("returns null when nothing is near the tap", () => {
    expect(pickObject([star("a", 100, 100, 1)], { x: 200, y: 200 })).toBeNull();
    expect(pickObject([], { x: 0, y: 0 })).toBeNull();
  });

  it("picks the object under the finger", () => {
    const hits = [star("a", 100, 100, 3), star("b", 300, 300, 3)];
    expect(pickObject(hits, { x: 103, y: 98 }).id).toBe("a");
  });

  it("counts taps up to the touch radius from the object's edge", () => {
    const hits = [star("a", 100, 100, 3, 2)];
    expect(pickObject(hits, { x: 100 + 2 + TOUCH_RADIUS_PX - 1, y: 100 })).not.toBeNull();
    expect(pickObject(hits, { x: 100 + 2 + TOUCH_RADIUS_PX + 1, y: 100 })).toBeNull();
  });

  it("prefers a bright star nearby over a faint star right under the finger", () => {
    const hits = [star("sirius", 115, 100, -1.4, 4), star("faint", 100, 100, 4.5, 1)];
    expect(pickObject(hits, { x: 100, y: 100 }).id).toBe("sirius");
  });

  it("still picks a faint star when the bright one is not that close", () => {
    const hits = [star("mimosa", 120, 100, 1.3, 3), star("faint", 100, 100, 4, 1)];
    expect(pickObject(hits, { x: 100, y: 100 }).id).toBe("faint");
  });

  it("picks the Moon when tapping anywhere on its disk", () => {
    const moon = { kind: "body", id: "Moon", x: 100, y: 100, mag: -12, radius: 30 };
    expect(pickObject([moon], { x: 125, y: 100 }).id).toBe("Moon");
  });

  it("ignores stars fainter than maxStarMag, but never planets", () => {
    const hits = [star("faint", 100, 100, 4.5)];
    expect(pickObject(hits, { x: 100, y: 100 }, { maxStarMag: 3 })).toBeNull();
    const mars = { kind: "body", id: "Mars", x: 100, y: 100, mag: 4.5, radius: 3 };
    expect(pickObject([mars], { x: 100, y: 100 }, { maxStarMag: 3 }).id).toBe("Mars");
  });

  it("does not let the Sun's brightness win from far away", () => {
    const sun = { kind: "body", id: "Sun", x: 100, y: 100, mag: -26.7, radius: 9 };
    const nearStar = star("near", 140, 100, 1, 2);
    expect(pickObject([sun, nearStar], { x: 140, y: 100 }).id).toBe("near");
  });
});
