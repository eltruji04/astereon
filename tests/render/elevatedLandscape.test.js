/**
 * The landscape seen from high up (src/render/elevatedLandscape.js) and its
 * data, the city from the Mirador of the Intendencia (landscape-mirador.json).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildElevatedPanorama,
  curveDropM,
  elevatedDirection,
  elevatedItems,
  elevatedLayout,
  elevatedSkyline,
  seaHorizonAltDeg,
} from "../../src/render/elevatedLandscape.js";
import { skylineAltDeg } from "../../src/render/horizon.js";
import { SKY_STYLE } from "../../src/render/theme.js";

const RAD = 180 / Math.PI;
const mirador = JSON.parse(readFileSync(new URL("../../public/data/landscape-mirador.json", import.meta.url), "utf-8"));

function metersBetween(lat1, lon1, lat2, lon2) {
  const dy = (lat2 - lat1) * 111_320;
  const dx = (lon2 - lon1) * 111_320 * Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

/** A tiny scene: flat ground at sea level and, 100 m north, a block 20 m wide. */
function blockScene(heightM, eyeM = 80) {
  const p = [
    [-10, 90],
    [10, 90],
    [10, 110],
    [-10, 110],
  ];
  return {
    viewpoint: { eyeM },
    buildings: [{ b: 0, h: heightM, p }],
    rings: [10, 100, 1000],
    sectorDeg: 90,
    ground: [
      [0, 0, 0],
      [0, 0, 0, 2, 1, 0],
    ],
    lights: [0, 500, 10],
    streetLights: [500, 0, 6],
  };
}

describe("curveDropM and elevatedDirection", () => {
  it("drops far things behind the Earth's curve: d² / 2R, a little less with refraction", () => {
    // 10 km: 100 000 000 / 12 742 000 = 7.85 m, times (1 − 0.13) = 6.83 m
    expect(curveDropM(10_000)).toBeCloseTo(6.83, 2);
    expect(curveDropM(1000)).toBeCloseTo(0.0683, 3);
  });

  it("finds the azimuth (north +y, east +x) and the altitude from the eyes' height", () => {
    expect(elevatedDirection(0, 100, 80, 80).azDeg).toBeCloseTo(0, 6);
    expect(elevatedDirection(100, 0, 80, 80).azDeg).toBeCloseTo(90, 6);
    // 100 m away and 100 m below the eyes: 45° down (the curve drops it 0.7 mm more)
    expect(elevatedDirection(0, -100, 0, 100).altDeg).toBeCloseTo(-45, 3);
  });

  it("puts the sea's horizon where the line of sight just touches the water", () => {
    const eyeM = 117.4;
    // The highest the water can be seen, trying every distance
    let best = -90;
    for (let d = 1000; d < 100_000; d += 50) best = Math.max(best, elevatedDirection(0, d, 0, eyeM).altDeg);
    expect(seaHorizonAltDeg(eyeM)).toBeCloseTo(best, 3);
    // From 117 m: about a third of a degree below the true horizon
    expect(seaHorizonAltDeg(eyeM)).toBeCloseTo(-0.324, 3);
  });
});

describe("elevatedItems", () => {
  it("keeps the walls that face us (the south one) and the roof of a building below the eyes", () => {
    const [item] = elevatedItems(blockScene(20), 300);
    expect(item.walls).toHaveLength(1);
    expect(item.walls[0].a[1]).toBe(90);
    expect(item.walls[0].b[1]).toBe(90);
    expect(item.roof).toBe(true);
  });

  it("leaves out the roof of a building taller than the eyes", () => {
    expect(elevatedItems(blockScene(95), 300)[0].roof).toBe(false);
  });

  it("orders the buildings from farthest to nearest, for the painter's algorithm", () => {
    const scene = blockScene(20);
    scene.buildings.push({ b: 0, h: 20, p: scene.buildings[0].p.map(([x, y]) => [x, y * 5]) });
    const distances = elevatedItems(scene, 300).map((item) => item.d);
    expect(distances[0]).toBeGreaterThan(distances[1]);
  });
});

describe("elevatedSkyline and elevatedLayout", () => {
  it("rises to a building's top and stays at the ground's far edge elsewhere", () => {
    const scene = blockScene(95);
    const skyline = elevatedSkyline(scene, elevatedItems(scene, 300));
    // The top of the near wall, straight north: atan((95 − 80) / 90)
    expect(skylineAltDeg(skyline, 0)).toBeCloseTo(Math.atan(15 / 90) * RAD, 1);
    // East: the far ring's edge, 1000 m away at sea level
    expect(skylineAltDeg(skyline, 90)).toBeCloseTo(Math.atan2(-curveDropM(1000) - 80, 1000) * RAD, 4);
  });

  it("covers from 2° above the skyline down to straight below", () => {
    const scene = blockScene(95);
    const layout = elevatedLayout(elevatedSkyline(scene, elevatedItems(scene, 300)));
    expect(layout.topAltDeg).toBe(Math.ceil(Math.atan(15 / 90) * RAD) + 2);
    expect(layout.bottomAltDeg).toBe(-90);
  });
});

describe("buildElevatedPanorama", () => {
  it("draws a strip as wide as the 360° and as tall as its layout, with the layout attached", () => {
    const scene = blockScene(20);
    const items = elevatedItems(scene, 300);
    const layout = elevatedLayout(elevatedSkyline(scene, items));
    // A canvas that only counts what is drawn on it (there is no screen in the tests)
    let fills = 0;
    const ctx = new Proxy(
      {},
      {
        get: (target, key) => (key in target ? target[key] : key.startsWith("fill") ? () => fills++ : () => {}),
        set: (target, key, value) => ((target[key] = value), true),
      },
    );
    const strip = buildElevatedPanorama(
      scene,
      items,
      SKY_STYLE.landscape,
      (width, height) => ({ width, height, getContext: () => ctx }),
      layout,
    );
    expect(strip.width).toBe(360 * layout.pxPerDeg);
    expect(strip.height).toBe((layout.topAltDeg + 90) * layout.pxPerDeg);
    expect(strip.layout).toBe(layout);
    expect(fills).toBeGreaterThan(5);
  });
});

describe("landscape-mirador.json", () => {
  const items = elevatedItems(mirador, 300);
  const skyline = elevatedSkyline(mirador, items);
  const { latDeg, lonDeg, groundM, eyeM } = mirador.viewpoint;

  it("credits OpenStreetMap and Copernicus as their licenses ask", () => {
    const [osm, dem] = mirador.meta.sources;
    expect(osm.license).toMatch(/ODbL/);
    expect(osm.credit).toMatch(/OpenStreetMap contributors/);
    expect(dem.credit).toMatch(/^produced using Copernicus WorldDEM-30 © DLR e\.V\. 2010-2014 and © Airbus/);
    expect(dem.disclaimer).toMatch(/do not incur any liability for any use of the Copernicus WorldDEM-30/);
  });

  it("is seen from the Intendencia, 80 m above the street and about 2.5 km from the sky's point", () => {
    // The Palacio Municipal, 18 de Julio 1360
    expect(metersBetween(latDeg, lonDeg, -34.9058, -56.1851)).toBeLessThan(30);
    const fromFing = metersBetween(latDeg, lonDeg, -34.91973, -56.16687);
    expect(fromFing).toBeGreaterThan(2000);
    expect(fromFing).toBeLessThan(3000);
    expect(eyeM).toBeCloseTo(groundM + 81.6, 1);
    // The Centro is on a low ridge: some 30 to 40 m above sea level
    expect(groundM).toBeGreaterThan(30);
    expect(groundM).toBeLessThan(40);
  });

  it("has the ground in rings that grow outward, each covering the whole circle", () => {
    expect(mirador.ground).toHaveLength(mirador.rings.length - 1);
    for (let k = 1; k < mirador.rings.length; k++) expect(mirador.rings[k]).toBeGreaterThan(mirador.rings[k - 1]);
    for (const ring of mirador.ground) {
      expect(ring.length % 3).toBe(0);
      expect(ring[0]).toBe(0);
      for (let i = 3; i < ring.length; i += 3) expect(ring[i]).toBeGreaterThan(ring[i - 3]);
      for (let i = 1; i < ring.length; i += 3) expect([0, 1, 3]).toContain(ring[i]);
    }
  });

  it("has the buildings near it in 3D, and the rest of the city as lights", () => {
    expect(items.length).toBeGreaterThan(1000);
    expect(mirador.lights.length / 3).toBeGreaterThan(2000);
    expect(mirador.streetLights.length / 3).toBeGreaterThan(2000);
  });

  it("sees the river's horizon to the south, a third of a degree down", () => {
    for (let az = 160; az <= 220; az += 5) {
      expect(skylineAltDeg(skyline, az)).toBeCloseTo(seaHorizonAltDeg(eyeM), 1);
      expect(skylineAltDeg(skyline, az)).toBeLessThan(0);
    }
  });

  it("has Torre El Gaucho next door, rising above the eyes to the northeast", () => {
    // 95 m tall, about 90 m away: some 13° up
    for (let az = 55; az <= 65; az += 5) expect(skylineAltDeg(skyline, az)).toBeGreaterThan(9);
  });

  it("has the Torre de las Telecomunicaciones (Antel) a little above the horizon to the northwest", () => {
    // 158 m tall and 1.8 km away, near the port: about 1.4°
    const top = Math.max(...[329, 329.5, 330, 330.5, 331].map((az) => skylineAltDeg(skyline, az)));
    expect(top).toBeGreaterThan(1);
    expect(top).toBeLessThan(2);
  });

  it("has the Cerro across the bay, barely above the water's horizon: about the height of the eyes", () => {
    const cerro = Math.max(...[285, 285.5, 286, 286.5].map((az) => skylineAltDeg(skyline, az)));
    expect(cerro - seaHorizonAltDeg(eyeM)).toBeGreaterThan(0.15);
    expect(cerro).toBeLessThan(0.3);
  });

  it("fits in its panorama strip", () => {
    expect(Math.max(...skyline.altDeg)).toBeLessThan(elevatedLayout(skyline).topAltDeg);
  });
});
