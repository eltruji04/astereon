import { describe, expect, it } from "vitest";
import { addTrailStep, createTrails, prepareTrails } from "../../src/render/trails.js";
import { SKY_STYLE } from "../../src/render/theme.js";

/** A canvas that only records the lines drawn on it. */
function fakeCanvas() {
  const lines = [];
  let from = null;
  const ctx = {
    save() {},
    restore() {},
    setTransform() {},
    clearRect: () => lines.splice(0),
    beginPath() {},
    moveTo: (x, y) => (from = { x, y }),
    lineTo: (x, y) => lines.push({ from, to: { x, y } }),
    stroke() {},
  };
  return { width: 0, height: 0, lines, getContext: () => ctx };
}

const at = (minutes) => new Date(Date.UTC(2026, 11, 14, 2, minutes));
const star = (x, y) => ({ key: "sirius", x, y, width: 1, color: "white" });

describe("star trails", () => {
  it("draw a segment from where a star was to where it is", () => {
    const trails = createTrails(fakeCanvas);
    trails.recording = true;
    prepareTrails(trails, "view", at(0), 100, 100);
    addTrailStep(trails, [star(10, 10)], at(0), 1, SKY_STYLE.trails, 50);
    addTrailStep(trails, [star(12, 11)], at(1), 1, SKY_STYLE.trails, 50);
    expect(trails.canvas.lines).toEqual([{ from: { x: 10, y: 10 }, to: { x: 12, y: 11 } }]);
  });

  it("skip a jump, and forget a star that was not seen in a frame", () => {
    const trails = createTrails(fakeCanvas);
    trails.recording = true;
    prepareTrails(trails, "view", at(0), 100, 100);
    addTrailStep(trails, [star(10, 10)], at(0), 1, SKY_STYLE.trails, 50);
    addTrailStep(trails, [star(90, 90)], at(1), 1, SKY_STYLE.trails, 50); // too far: a jump
    addTrailStep(trails, [], at(2), 1, SKY_STYLE.trails, 50); // hidden behind a building
    addTrailStep(trails, [star(91, 91)], at(3), 1, SKY_STYLE.trails, 50);
    expect(trails.canvas.lines).toEqual([]);
  });

  it("start again when the view changes, and when the time changes without playing", () => {
    const trails = createTrails(fakeCanvas);
    trails.recording = true;
    prepareTrails(trails, "view", at(0), 100, 100);
    addTrailStep(trails, [star(10, 10)], at(0), 1, SKY_STYLE.trails, 50);
    addTrailStep(trails, [star(11, 10)], at(1), 1, SKY_STYLE.trails, 50);
    expect(trails.canvas.lines).toHaveLength(1);

    // Paused: drawn again at the same moment, the trails stay
    trails.recording = false;
    prepareTrails(trails, "view", at(1), 100, 100);
    expect(trails.canvas.lines).toHaveLength(1);

    // The time bar moved: they start again
    prepareTrails(trails, "view", at(30), 100, 100);
    expect(trails.canvas.lines).toHaveLength(0);

    trails.recording = true;
    addTrailStep(trails, [star(10, 10)], at(30), 1, SKY_STYLE.trails, 50);
    addTrailStep(trails, [star(11, 10)], at(31), 1, SKY_STYLE.trails, 50);
    // The view was dragged: they start again
    prepareTrails(trails, "another view", at(31), 100, 100);
    expect(trails.canvas.lines).toHaveLength(0);
    expect(trails.previous.size).toBe(0);
  });
});
