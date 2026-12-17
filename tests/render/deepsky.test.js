import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import { createSkyContext, starToHorizontal } from "../../src/astro/coordinates.js";
import { nearestCulmination } from "../../src/astro/events.js";
import { TAP_MAG, nameSpots, screenRadius, skyAxes } from "../../src/render/deepsky.js";
import { fitView } from "../../src/render/projection.js";
import { pickObject } from "../../src/ui/sky/picking.js";

const { objects } = JSON.parse(readFileSync(new URL("../../public/data/deepsky.json", import.meta.url), "utf-8"));
const find = (id) => objects.find((o) => o.id === id);

describe("screenRadius", () => {
  it("draws an object at its real size", () => {
    // The Large Magellanic Cloud is 646′ = 10.8° long: half of it at 10 px per degree is 54 px
    expect(screenRadius(646, 10, 5)).toBeCloseTo(53.8, 1);
  });

  it("never draws one smaller than the minimum, so it can be seen and tapped", () => {
    expect(screenRadius(7.8, 3.5, 5)).toBe(5); // the Jewel Box on a phone
  });
});

describe("skyAxes", () => {
  it("points celestial north up and east to the left when looking south at an object on the meridian", () => {
    // From the southern hemisphere, looking south: north is towards the
    // zenith (up) and east is on the left, like on a southern sky chart
    const lmc = find("lmc");
    const target = { kind: "star", raHours: lmc.raHours, decDeg: lmc.decDeg };
    const date = nearestCulmination(target, new Date("2026-12-11T03:00:00Z"), FING).date;
    const sky = createSkyContext(date, FING);
    const { altDeg, azDeg } = starToHorizontal(lmc, sky);
    const frame = fitView({ width: 400, height: 800 }, { azDeg, altDeg, fovDeg: 60 });
    const center = frame.toScreen(altDeg, azDeg);
    const { north, east } = skyAxes(lmc, sky, frame, center);
    expect(north.y).toBeLessThan(-0.99); // up on screen
    expect(east.x).toBeLessThan(-0.99); // to the left
  });
});

describe("nameSpots", () => {
  it("tries below first, then above, then the sides", () => {
    const spots = nameSpots({ x: 100, y: 100, labelRadius: 5 });
    expect(spots.map((s) => [s.x, s.y])).toEqual([
      [100, 115],
      [100, 85],
      [115, 100],
      [85, 100],
    ]);
  });

  it("keeps the name near the middle of a big object", () => {
    expect(nameSpots({ x: 0, y: 0, labelRadius: 200 })[0].y).toBe(28);
  });
});

describe("tapping a deep-sky object", () => {
  const nebula = { kind: "deepsky", id: "orion-nebula", x: 100, y: 100, radius: 5, mag: TAP_MAG };

  it("wins over a fainter star right next to it (the Orion Nebula over Hatysa, magnitude 2.8)", () => {
    const hatysa = { kind: "star", id: "hatysa", x: 102, y: 101, radius: 2, mag: 2.8 };
    expect(pickObject([hatysa, nebula], { x: 101, y: 100 }).id).toBe("orion-nebula");
  });

  it("loses to a much brighter star at the same spot", () => {
    const rigel = { kind: "star", id: "rigel", x: 101, y: 100, radius: 3, mag: 0.1 };
    expect(pickObject([nebula, rigel], { x: 101, y: 100 }).id).toBe("rigel");
  });
});
