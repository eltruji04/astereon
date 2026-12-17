import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { skylineAltDeg } from "../../src/render/horizon.js";
import {
  EYE_HEIGHT_M,
  PANORAMA,
  directionOf,
  groundAltDeg,
  panoramaLayout,
  sceneItems,
  skylineOf,
} from "../../src/render/landscape3d.js";

const readScene = (file) => JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url), "utf-8"));
const scene = readScene("landscape-fing.json");
const pocitos = readScene("landscape-pocitos.json");

/** The ground kind under a point (1 is water): find its ring, then the run that covers its azimuth. */
function groundKindAt(landscape, x, y) {
  const r = Math.hypot(x, y);
  const az = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
  const k = landscape.rings.findIndex((ring, i) => r >= ring && r < landscape.rings[i + 1]);
  if (k < 0) return 0;
  return landscape.ground[k].find(([from, to]) => from <= az && az < to)?.[2] ?? 0;
}

/** Buildings whose middle is on the water. */
function buildingsOnWater(landscape) {
  return landscape.buildings.filter((building) => {
    const cx = building.p.reduce((sum, [x]) => sum + x, 0) / building.p.length;
    const cy = building.p.reduce((sum, [, y]) => sum + y, 0) / building.p.length;
    return groundKindAt(landscape, cx, cy) === 1;
  });
}

function insidePolygon(points, x, y) {
  let result = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) result = !result;
  }
  return result;
}

function distanceToSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Trees inside a building or touching one with their canopy. */
function treesTouchingBuildings(landscape) {
  return landscape.trees.filter(([x, y, h]) => {
    const reach = 0.42 * h; // canopy half-width, as drawn
    return landscape.buildings.some(
      (b) =>
        insidePolygon(b.p, x, y) || b.p.some((a, i) => distanceToSegment([x, y], a, b.p[(i + 1) % b.p.length]) < reach),
    );
  });
}

/** Distance in meters between two points given in degrees (flat Earth: fine for a few km). */
function metersBetween(lat1, lon1, lat2, lon2) {
  const dyM = (lat1 - lat2) * 111_320;
  const dxM = (lon1 - lon2) * 111_320 * Math.cos((34.92 * Math.PI) / 180);
  return Math.hypot(dxM, dyM);
}

describe("skylineAltDeg", () => {
  // A tiny made-up skyline: 4 values, one every 90°
  const square = { stepDeg: 90, altDeg: [0, 10, 0, 2] };

  it("gives the stored value on each step, and straight lines between", () => {
    expect(skylineAltDeg(square, 90)).toBe(10);
    expect(skylineAltDeg(square, 45)).toBe(5);
  });

  it("wraps around north (from 359° back to 0°)", () => {
    expect(skylineAltDeg(square, 315)).toBe(1);
    expect(skylineAltDeg(square, -45)).toBe(1);
  });

  it("is a flat horizon without a landscape", () => {
    expect(skylineAltDeg(null, 123)).toBe(0);
  });
});

describe("directionOf and groundAltDeg", () => {
  it("finds the azimuth: north is +y, east is +x", () => {
    expect(directionOf(0, 100, EYE_HEIGHT_M).azDeg).toBeCloseTo(0);
    expect(directionOf(100, 0, EYE_HEIGHT_M).azDeg).toBeCloseTo(90);
    expect(directionOf(0, -100, EYE_HEIGHT_M).azDeg).toBeCloseTo(180);
    expect(directionOf(-100, 0, EYE_HEIGHT_M).azDeg).toBeCloseTo(270);
  });

  it("finds the altitude from height and distance: atan((z − eye) / d)", () => {
    // A 101.6 m tall point 100 m away: 100 m above the eye, at 45°
    expect(directionOf(100, 0, 100 + EYE_HEIGHT_M).altDeg).toBeCloseTo(45);
    expect(directionOf(100, 0, EYE_HEIGHT_M).altDeg).toBeCloseTo(0);
  });

  it("puts the ground below the horizon, closer to it the farther it is", () => {
    expect(groundAltDeg(10)).toBeCloseTo(-9.09, 1);
    expect(groundAltDeg(1000)).toBeLessThan(0);
    expect(groundAltDeg(1000)).toBeGreaterThan(groundAltDeg(100));
  });
});

describe("sceneItems", () => {
  // A 10 m square building, 100 m north of us, 20 m tall
  const box = {
    h: 20,
    b: 0,
    p: [
      [-5, 95],
      [5, 95],
      [5, 105],
      [-5, 105],
    ],
  };

  it("keeps only the walls that face us (here, the south one)", () => {
    const walls = sceneItems({ buildings: [box], trees: [] }, 300);
    expect(walls).toHaveLength(1);
    expect(walls[0].a[1]).toBe(95);
    expect(walls[0].b[1]).toBe(95);
  });

  it("does the same whichever way the outline goes", () => {
    const reversed = { ...box, p: [...box.p].reverse() };
    expect(sceneItems({ buildings: [reversed], trees: [] }, 300)).toHaveLength(1);
  });

  it("orders everything from farthest to nearest, for the painter's algorithm", () => {
    const items = sceneItems(
      {
        buildings: [box],
        trees: [
          [0, 50, 10],
          [0, 300, 10],
        ],
      },
      300,
    );
    const distances = items.map((item) => item.d);
    expect(distances).toEqual([...distances].sort((a, b) => b - a));
  });
});

describe("skylineOf", () => {
  it("rises to the top of a building, and stays flat elsewhere", () => {
    const box = {
      h: 20,
      b: 0,
      p: [
        [-5, 95],
        [5, 95],
        [5, 105],
        [-5, 105],
      ],
    };
    const skyline = skylineOf(sceneItems({ buildings: [box], trees: [] }, 300));
    // The south wall's top, straight north: atan((20 − 1.6) / 95)
    expect(skylineAltDeg(skyline, 0)).toBeCloseTo((Math.atan(18.4 / 95) * 180) / Math.PI, 1);
    expect(skylineAltDeg(skyline, 90)).toBe(0);
  });
});

describe("landscape-fing.json", () => {
  const items = sceneItems(scene, 300);
  const skyline = skylineOf(items);

  it("credits OpenStreetMap, as its license (ODbL) requires", () => {
    expect(scene.meta.license).toMatch(/ODbL/);
    expect(scene.meta.attribution).toMatch(/OpenStreetMap contributors/);
  });

  it("is seen from the Rambla Wilson, a few hundred meters from the sky's point", () => {
    const { latDeg, lonDeg } = scene.meta.viewpoint;
    expect(metersBetween(latDeg, lonDeg, -34.91973, -56.16687)).toBeLessThan(500);
  });

  it("has buildings, trees, and ground rings that grow outward", () => {
    expect(scene.buildings.length).toBeGreaterThan(500);
    expect(scene.trees.length).toBeGreaterThan(100);
    for (let k = 1; k < scene.rings.length; k++) expect(scene.rings[k]).toBeGreaterThan(scene.rings[k - 1]);
    expect(scene.ground).toHaveLength(scene.rings.length - 1);
  });

  it("has the river to the west: water in the far rings", () => {
    const farRing = scene.ground.at(-1);
    const isWater = (az) => farRing.some(([from, to, kind]) => kind === 1 && from <= az && az < to);
    for (let az = 240; az <= 280; az += 5) expect(isWater(az)).toBe(true);
    // Farther northwest the coast turns: past the bay it is land again (Barrio Sur)
    expect(isWater(300)).toBe(false);
  });

  it("has no building standing on the water", () => {
    expect(buildingsOnWater(scene)).toEqual([]);
  });

  it("has no tree inside a building or touching one with its canopy", () => {
    expect(treesTouchingBuildings(scene)).toEqual([]);
  });

  it("has nothing above the horizon toward the river", () => {
    for (let az = 245; az <= 285; az += 1) expect(skylineAltDeg(skyline, az)).toBeLessThan(0.5);
  });

  it("has Torre Patria as the tallest building, behind the Facultad (east)", () => {
    // 26 floors × 3.2 m = 83.2 m, about 370 m away: atan(81.6 / 370) ≈ 12.4–12.7°
    const walls = items.filter((item) => item.kind === "wall");
    const tallest = walls.reduce(
      (best, wall) => {
        const alt = directionOf(wall.a[0], wall.a[1], wall.top).altDeg;
        return alt > best.alt ? { alt, az: directionOf(wall.a[0], wall.a[1], 0).azDeg } : best;
      },
      { alt: 0, az: 0 },
    );
    expect(tallest.alt).toBeGreaterThan(12);
    expect(tallest.alt).toBeLessThan(13.5);
    expect(tallest.az).toBeGreaterThan(90);
    expect(tallest.az).toBeLessThan(110);
  });

  it("fits in the panorama strip (nothing is cut off at its top)", () => {
    // The nearest park trees are the highest: a 14 m tree 44 m away reaches about 15.6°
    expect(Math.max(...skyline.altDeg)).toBeLessThan(PANORAMA.topAltDeg);
    // ...so it keeps the original strip
    expect(panoramaLayout(skyline)).toBe(PANORAMA);
  });
});

describe("landscape-pocitos.json", () => {
  const items = sceneItems(pocitos, 300);
  const skyline = skylineOf(items);

  it("credits OpenStreetMap, as its license (ODbL) requires", () => {
    expect(pocitos.meta.license).toMatch(/ODbL/);
    expect(pocitos.meta.attribution).toMatch(/OpenStreetMap contributors/);
  });

  it("is seen from the rambla near the Buceo end of the beach, the chosen spot", () => {
    const { latDeg, lonDeg } = pocitos.meta.viewpoint;
    expect(metersBetween(latDeg, lonDeg, -34.9095, -56.1425)).toBeLessThan(50);
    // About 2.5 km from the FING, where the sky is computed
    expect(metersBetween(latDeg, lonDeg, -34.91973, -56.16687)).toBeLessThan(3000);
  });

  it("has buildings, and towers added only where OpenStreetMap has none on the rambla", () => {
    expect(pocitos.buildings.length).toBeGreaterThan(300);
    const filled = pocitos.buildings.filter((b) => b.fill);
    expect(filled.length).toBeGreaterThan(0);
    expect(filled.length).toBeLessThan(pocitos.buildings.length / 5);
    for (const tower of filled) expect(tower.h).toBe(32); // 10 floors × 3.2 m
    expect(pocitos.buildings.some((b) => b.fing)).toBe(false);
  });

  it("has the open river to the south and southeast", () => {
    const farRing = pocitos.ground.at(-1);
    const isWater = (az) => farRing.some(([from, to, kind]) => kind === 1 && from <= az && az < to);
    for (let az = 110; az <= 200; az += 5) expect(isWater(az)).toBe(true);
    // Nothing on the horizon from south-southeast to southwest (a low
    // building on the beach, 50 m away, covers part of the southeast)
    for (let az = 140; az <= 220; az += 1) expect(skylineAltDeg(skyline, az)).toBeLessThan(0.5);
  });

  it("has no building standing on the water and no tree touching a building", () => {
    expect(buildingsOnWater(pocitos)).toEqual([]);
    expect(treesTouchingBuildings(pocitos)).toEqual([]);
  });

  it("gets a taller panorama strip: the towers behind the rambla rise far above 18°", () => {
    const highest = Math.max(...skyline.altDeg);
    expect(highest).toBeGreaterThan(40);
    const layout = panoramaLayout(skyline);
    expect(layout.topAltDeg).toBeGreaterThan(highest);
    expect(layout.bottomAltDeg).toBe(PANORAMA.bottomAltDeg);
    // Not much more memory than the Parque Rodó strip at 16 px per degree up to 18°
    const pixels = (l) => 360 * l.pxPerDeg * (l.topAltDeg - l.bottomAltDeg) * l.pxPerDeg;
    expect(pixels(layout)).toBeLessThan(2.5 * pixels(PANORAMA));
  });
});
