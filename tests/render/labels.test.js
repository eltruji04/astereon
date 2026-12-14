import { describe, expect, it } from "vitest";
import { placeLabels } from "../../src/render/sky.js";

// Every character 6 px wide, to keep the numbers simple
const measure = (text) => text.length * 6;
const star = (text, x, y) => ({ text, x, y, radius: 2 });

describe("placeLabels", () => {
  it("writes a lone name to the right of its star", () => {
    expect(placeLabels([star("Vega", 100, 100)], measure, 6)).toEqual([{ x: 108, y: 100, text: "Vega" }]);
  });

  it("moves a name to the left when a brighter star's name takes the right side", () => {
    // Rigil Kentaurus (brighter) is 20 px to the right of Hadar
    const placed = placeLabels([star("Rigil Kentaurus", 120, 100), star("Hadar", 100, 100)], measure, 6);
    expect(placed[0]).toEqual({ x: 128, y: 100, text: "Rigil Kentaurus" });
    expect(placed[1].x + measure("Hadar")).toBeLessThanOrEqual(100 - 2);
  });

  it("leaves out a name with no room on either side", () => {
    // Toliman sits right on top of Rigil Kentaurus
    const placed = placeLabels([star("Rigil Kentaurus", 100, 100), star("Toliman", 101, 100)], measure, 6);
    expect(placed.map((p) => p.text)).toEqual(["Rigil Kentaurus"]);
  });

  it("keeps away from places taken beforehand, like a planet's name (step 45)", () => {
    // Mars's name covers the right of Antares: its name goes to the left
    const marsName = { x: 96, y: 91, w: 60, h: 18 };
    const placed = placeLabels([star("Antares", 100, 100)], measure, 6, [marsName]);
    expect(placed).toEqual([{ x: 100 - 2 - 6 - measure("Antares"), y: 100, text: "Antares" }]);
  });
});
