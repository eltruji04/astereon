import { describe, expect, it } from "vitest";
import { HALO_WIDTH_PX, fillLabel, withoutLabelHalos } from "../../src/render/labelHalo.js";
import { NIGHT_SKY_STYLE, SKY_STYLE } from "../../src/render/theme.js";

/** A canvas context that only writes down what is drawn. */
function recordingContext() {
  const calls = [];
  const ctx = {
    lineJoin: "miter",
    lineWidth: 1,
    strokeStyle: "#000",
    save: () => calls.push(["save"]),
    restore: () => calls.push(["restore"]),
    strokeText: (text, x, y) => calls.push(["stroke", text, x, y, ctx.strokeStyle, ctx.lineWidth]),
    fillText: (text, x, y) => calls.push(["fill", text, x, y]),
  };
  return { ctx, calls };
}

describe("fillLabel", () => {
  it("draws the dark edge first and the letters on top", () => {
    const { ctx, calls } = recordingContext();
    fillLabel(ctx, "Sirio", 10, 20, "rgba(0, 0, 0, 0.6)");
    expect(calls).toEqual([
      ["save"],
      ["stroke", "Sirio", 10, 20, "rgba(0, 0, 0, 0.6)", HALO_WIDTH_PX],
      ["restore"],
      ["fill", "Sirio", 10, 20],
    ]);
  });

  it("without a halo color, only writes the letters", () => {
    const { ctx, calls } = recordingContext();
    fillLabel(ctx, "Sirio", 10, 20);
    expect(calls).toEqual([["fill", "Sirio", 10, 20]]);
  });
});

describe("names on the sky have a dark edge", () => {
  for (const [mode, style] of [
    ["normal", SKY_STYLE],
    ["red mode", NIGHT_SKY_STYLE],
  ]) {
    it(`in ${mode}: stars and planets, moons, constellations, deep sky and satellites`, () => {
      for (const label of [
        style.bodies.label,
        style.bodies.moons.label,
        style.constellations.label,
        style.deepSky.label,
        style.satellites.label,
      ]) {
        expect(label.halo).toMatch(/^rgba\(0, 0, 0, /); // black: no blue light in red mode
      }
    });
  }
});

describe("withoutLabelHalos", () => {
  it("takes the dark edge off every name and leaves the rest as it was", () => {
    const plain = withoutLabelHalos(SKY_STYLE);
    for (const label of [
      plain.bodies.label,
      plain.bodies.moons.label,
      plain.constellations.label,
      plain.deepSky.label,
      plain.satellites.label,
    ]) {
      expect(label.halo).toBeNull();
    }
    expect(plain.bodies.label.font).toBe(SKY_STYLE.bodies.label.font);
    expect(plain.constellations.line).toBe(SKY_STYLE.constellations.line);
    expect(SKY_STYLE.bodies.label.halo).not.toBeNull(); // the original is untouched
  });
});
