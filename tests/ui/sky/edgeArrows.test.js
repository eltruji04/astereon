import { describe, expect, it } from "vitest";
import { edgePoint, placeArrows } from "../../../src/ui/sky/edgeArrows.js";
import { fitView } from "../../../src/render/projection.js";

const BOX = { left: 0, right: 400, top: 100, bottom: 500 }; // center (200, 300)

describe("edgePoint", () => {
  it("gives no arrow for a point inside the free part of the screen", () => {
    expect(edgePoint({ x: 200, y: 300 }, BOX)).toBeNull();
    expect(edgePoint({ x: 399, y: 101 }, BOX)).toBeNull();
  });

  it("puts the arrow on the edge, on the line from the center to the point", () => {
    const right = edgePoint({ x: 1000, y: 300 }, BOX);
    expect(right).toMatchObject({ x: 400, y: 300, side: "right" });
    expect(right.angleDeg).toBeCloseTo(0);

    const above = edgePoint({ x: 200, y: -900 }, BOX);
    expect(above).toMatchObject({ x: 200, y: 100, side: "top" });
    expect(above.angleDeg).toBeCloseTo(-90);

    // Down and to the left, more down than left: it meets the bottom edge
    const low = edgePoint({ x: 100, y: 900 }, BOX);
    expect(low.side).toBe("bottom");
    expect(low.y).toBe(500);
    expect(low.x).toBeCloseTo(200 - 100 * (200 / 600));
  });

  it("keeps the arrow `inset` pixels inside the edge", () => {
    const left = edgePoint({ x: -500, y: 300 }, BOX, 20);
    expect(left).toMatchObject({ y: 300, side: "left" });
    expect(left.x).toBeCloseTo(20);
  });

  it("still says the point is out when it is only under the inset", () => {
    // 10 px from the edge: on screen, no arrow, even if arrows go 20 px inside
    expect(edgePoint({ x: 390, y: 300 }, BOX, 20)).toBeNull();
  });
});

describe("placeArrows", () => {
  const toScreen = (altDeg, azDeg) => ({ x: azDeg, y: altDeg }); // a pretend projection

  it("leaves out what is on screen and what is straight behind (no direction)", () => {
    const items = [
      { key: "in", altDeg: 300, azDeg: 200 },
      { key: "out", altDeg: 300, azDeg: 900 },
    ];
    expect(placeArrows(items, toScreen, BOX).map((a) => a.key)).toEqual(["out"]);
    expect(placeArrows([{ key: "behind", altDeg: 0, azDeg: 0 }], () => null, BOX)).toEqual([]);
  });

  it("keeps the more important one when two would overlap", () => {
    const items = [
      { key: "chosen", altDeg: 300, azDeg: 900 },
      { key: "close", altDeg: 310, azDeg: 900 }, // 10 px further down the same edge
      { key: "far", altDeg: -900, azDeg: 200 }, // out the top: far from the others
    ];
    expect(placeArrows(items, toScreen, BOX).map((a) => a.key)).toEqual(["chosen", "far"]);
  });

  it("leaves out an arrow whose name would touch another one's", () => {
    // Two arrows on the top edge, 40 px apart: far enough for the arrows, not for "Saturno" and "Luna"
    const items = [
      { key: "a", name: "Saturno", altDeg: -900, azDeg: 200 },
      { key: "b", name: "Luna", altDeg: -900, azDeg: 440 }, // meets the top edge at x = 240
    ];
    expect(placeArrows(items, toScreen, BOX).map((a) => a.key)).toEqual(["a"]);
    // Without names they fit
    expect(placeArrows(items, toScreen, BOX, { nameWidth: () => 0 })).toHaveLength(2);
  });

  it("points the shortest way to an object behind the viewer, with the real projection", () => {
    // Looking south (azimuth 180°, 30° high); the object is in the north, low:
    // the shortest way there goes over the zenith, so the arrow points up
    const size = { width: 400, height: 600 };
    const frame = fitView(size, { azDeg: 180, altDeg: 30, fovDeg: 90 });
    const [arrow] = placeArrows([{ key: "n", altDeg: 5, azDeg: 0 }], frame.toScreen, {
      left: 0,
      right: 400,
      top: 0,
      bottom: 600,
    });
    expect(arrow.side).toBe("top");
  });

  it("points right to something in the west while looking south", () => {
    const size = { width: 400, height: 600 };
    const frame = fitView(size, { azDeg: 180, altDeg: 30, fovDeg: 90 });
    const [arrow] = placeArrows([{ key: "w", altDeg: 30, azDeg: 270 }], frame.toScreen, {
      left: 0,
      right: 400,
      top: 0,
      bottom: 600,
    });
    expect(arrow.side).toBe("right");
  });
});
