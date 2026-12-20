/**
 * A landscape seen from high up: the city from the Mirador of the
 * Intendencia, 80 m above the street (made by scripts/data/build_mirador.py).
 *
 * From there almost everything is below the horizon, so this scene differs
 * from the ramblas' (landscape3d.js), seen from the street:
 * - heights are meters above sea level, and the eyes are at scene.viewpoint.eyeM;
 * - the ground has its own height (the hills, the Cerro), and far things
 *   sink a little behind the Earth's curve;
 * - buildings are seen from above: their roofs are drawn too;
 * - the rest of the city is lights: dots on the roofs and along the main streets.
 *
 * Like the ramblas, it is drawn once into a 360° panorama strip, which
 * drawPanorama() in landscape3d.js places on the sky on every frame.
 */

import { DEG_TO_RAD, RAD_TO_DEG } from "../astro/angles.js";

export const EARTH_RADIUS_M = 6_371_000;
/**
 * Light bends a little along the Earth's curve, so far things look a bit
 * higher: it is usually counted as if the Earth were 1 / (1 − k) times
 * bigger, with k ≈ 0.13 (the coefficient of refraction used in surveying).
 */
export const REFRACTION_K = 0.13;

/** Pixels per degree of the strip: it covers more than 100° of altitude, so fewer than the ramblas' 16. */
const PX_PER_DEG = 8;
/** Width of each sampled step along a roof edge for the skyline, in degrees of azimuth. */
const SKYLINE_STEP_DEG = 0.5;
/** Far things fade toward farHaze: fully at this distance (times FAR_HAZE_MAX). */
const FAR_HAZE_M = 9000;
const FAR_HAZE_MAX = 0.7;
/** Walls nearer than this get lit windows and their roofs an outline. */
const DETAIL_M = 1400;
const FLOOR_M = 3.2;

/** How much lower a point at distance d looks because of the Earth's curve (meters). */
export function curveDropM(d) {
  return ((d * d) / (2 * EARTH_RADIUS_M)) * (1 - REFRACTION_K);
}

/**
 * Azimuth and altitude (degrees) of a point of the model, seen from eyes at
 * eyeM meters above sea level.
 *
 * @returns {{azDeg: number, altDeg: number, d: number}} d: horizontal distance in meters
 */
export function elevatedDirection(x, y, z, eyeM) {
  const d = Math.max(Math.hypot(x, y), 0.5);
  return {
    azDeg: (Math.atan2(x, y) * RAD_TO_DEG + 360) % 360,
    altDeg: Math.atan2(z - curveDropM(d) - eyeM, d) * RAD_TO_DEG,
    d,
  };
}

/**
 * Where the sea meets the sky: the "dip" of the horizon. The water is
 * seen highest at the distance where its line of sight just touches the
 * curve, d = √(2·h·R′), at −atan(2h / d) ≈ −√(2h / R′), with R′ = R / (1 − k).
 * From 117 m above sea level, about −0.32°.
 *
 * @param {number} eyeM height of the eyes above sea level
 */
export function seaHorizonAltDeg(eyeM) {
  const radius = EARTH_RADIUS_M / (1 - REFRACTION_K);
  const d = Math.sqrt(2 * eyeM * radius);
  return -Math.atan((2 * eyeM) / d) * RAD_TO_DEG;
}

/**
 * The buildings as the painter's algorithm needs them, from the farthest to
 * the nearest: for each, the walls that face us (with how much light they
 * get) and the roof, if it is below the eyes.
 *
 * @param {{viewpoint: {eyeM: number}, buildings: Array<{b: number, h: number, p: number[][]}>}} scene
 * @param {number} lightAzDeg direction the light comes from, for the shading
 */
export function elevatedItems(scene, lightAzDeg) {
  const light = [Math.sin(lightAzDeg * DEG_TO_RAD), Math.cos(lightAzDeg * DEG_TO_RAD)];
  const eyeM = scene.viewpoint.eyeM;
  const items = [];
  for (const building of scene.buildings) {
    const points = building.p;
    let area = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      area += ax * by - bx * ay;
      cx += ax / points.length;
      cy += ay / points.length;
    }
    const sign = area > 0 ? 1 : -1;
    const walls = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const length = Math.hypot(ex, ey);
      if (length < 0.3) continue;
      // Outward normal: the wall faces us if it points toward the viewpoint
      const nx = (sign * ey) / length;
      const ny = (-sign * ex) / length;
      if (nx * (a[0] + b[0]) + ny * (a[1] + b[1]) >= 0) continue;
      walls.push({ a, b, length, light: Math.max(0, nx * light[0] + ny * light[1]) });
    }
    const d = Math.hypot(cx, cy);
    items.push({ d, base: building.b, top: building.h, points, walls, roof: building.h - curveDropM(d) < eyeM });
  }
  return items.sort((u, v) => v.d - u.d);
}

/** Points along a straight line, every `step` meters (so it bends like it should on screen). */
function along(a, b, step) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
}

/** Runs of the ground in one ring: [fromSector, toSector, kind, heightM]. */
function groundRuns(ring, sectors) {
  const runs = [];
  for (let i = 0; i < ring.length; i += 3) {
    const to = i + 3 < ring.length ? ring[i + 3] : sectors;
    runs.push([ring[i], to, ring[i + 1], ring[i + 2] / 10]);
  }
  return runs;
}

/**
 * The skyline: for every half degree of azimuth, the altitude of the
 * highest thing there, the ground (the Cerro, the river's horizon) or a
 * roof (Torre El Gaucho, next to the Intendencia, rises about 10°).
 *
 * @returns {{stepDeg: number, altDeg: number[]}}
 */
export function elevatedSkyline(scene, items) {
  const eyeM = scene.viewpoint.eyeM;
  const count = Math.round(360 / SKYLINE_STEP_DEG);
  const altDeg = new Array(count).fill(-90);
  const raise = (azDeg, alt) => {
    const i = Math.round(azDeg / SKYLINE_STEP_DEG) % count;
    if (alt > altDeg[i]) altDeg[i] = alt;
  };
  const sectors = Math.round(360 / scene.sectorDeg);
  scene.ground.forEach((ring, k) => {
    const far = scene.rings[k + 1];
    for (const [from, to, , heightM] of groundRuns(ring, sectors)) {
      const alt = Math.atan2(heightM - curveDropM(far) - eyeM, far) * RAD_TO_DEG;
      const end = to * scene.sectorDeg;
      for (let azDeg = from * scene.sectorDeg; azDeg < end; azDeg += SKYLINE_STEP_DEG) raise(azDeg, alt);
    }
  });
  for (const item of items) {
    const step = Math.max(1, item.d * SKYLINE_STEP_DEG * DEG_TO_RAD * 0.5);
    for (let i = 0; i < item.points.length; i++) {
      for (const [x, y] of along(item.points[i], item.points[(i + 1) % item.points.length], step)) {
        const { azDeg, altDeg: alt } = elevatedDirection(x, y, item.top, eyeM);
        raise(azDeg, alt);
      }
    }
  }
  return { stepDeg: SKYLINE_STEP_DEG, altDeg };
}

/**
 * The strip for this landscape: from 2° above the highest point of the
 * skyline down to straight below (−90°), at PX_PER_DEG.
 *
 * @param {{altDeg: number[]}} skyline from elevatedSkyline()
 */
export function elevatedLayout(skyline) {
  return {
    pxPerDeg: PX_PER_DEG,
    topAltDeg: Math.min(Math.ceil(Math.max(...skyline.altDeg)) + 2, 89),
    bottomAltDeg: -90,
  };
}

/** [r, g, b] from a color given as an array, "#rrggbb" or "rgb(a)(…)". */
function rgbOf(color) {
  if (Array.isArray(color)) return color;
  if (color.startsWith("#")) return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return color
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number);
}

/**
 * Draws the panorama strip: the ground ring by ring from the farthest
 * (so near hills cover far ground), then the lights, then the buildings
 * from the farthest, each with its walls and its roof.
 *
 * @param {object} scene from landscape-mirador.json
 * @param {Array} items from elevatedItems()
 * @param {object} colors the landscape's colors (SKY_STYLE.landscape, or mixed with the day's)
 * @param {(width: number, height: number) => HTMLCanvasElement} createCanvas
 * @param {{pxPerDeg: number, topAltDeg: number, bottomAltDeg: number}} layout from elevatedLayout()
 * @returns {HTMLCanvasElement} with its layout attached, for drawPanorama()
 */
export function buildElevatedPanorama(scene, items, colors, createCanvas, layout) {
  const { pxPerDeg, topAltDeg, bottomAltDeg } = layout;
  const width = 360 * pxPerDeg;
  const height = (topAltDeg - bottomAltDeg) * pxPerDeg;
  const canvas = createCanvas(width, height);
  canvas.layout = layout;
  const ctx = canvas.getContext("2d");
  const eyeM = scene.viewpoint.eyeM;
  const Y = (altDeg) => (topAltDeg - altDeg) * pxPerDeg;
  const toStrip = (x, y, z) => {
    const { azDeg, altDeg } = elevatedDirection(x, y, z, eyeM);
    return [azDeg * pxPerDeg, Y(altDeg)];
  };
  const haze = rgbOf(colors.farHaze);
  const hazeOf = (d) => Math.min(1, d / FAR_HAZE_M) * FAR_HAZE_MAX;
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  const fillShape = (points) => {
    const xs = points.map((p) => p[0]);
    // A shape that crosses north is moved to one side and drawn twice
    if (Math.max(...xs) - Math.min(...xs) > width / 2) {
      points = points.map(([x, y]) => [x < width / 2 ? x + width : x, y]);
    }
    for (const shift of [0, -width]) {
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x + shift, y) : ctx.moveTo(x + shift, y)));
      ctx.closePath();
      ctx.fill();
    }
  };

  // Ground, from the farthest ring
  const kinds = { 0: rgbOf(colors.land), 1: rgbOf(colors.water), 3: rgbOf(colors.green) };
  const sectors = Math.round(360 / scene.sectorDeg);
  const sectorPx = scene.sectorDeg * pxPerDeg;
  for (let k = scene.ground.length - 1; k >= 0; k--) {
    const near = scene.rings[k];
    const far = scene.rings[k + 1];
    const t = hazeOf(far);
    for (const [from, to, kind, heightM] of groundRuns(scene.ground[k], sectors)) {
      const top = Y(Math.atan2(heightM - curveDropM(far) - eyeM, far) * RAD_TO_DEG);
      const bottom = Y(Math.atan2(heightM - curveDropM(near) - eyeM, near) * RAD_TO_DEG);
      ctx.fillStyle = rgb(mix(kinds[kind] ?? kinds[0], haze, t));
      ctx.fillRect(from * sectorPx, top, (to - from) * sectorPx + 0.6, bottom - top + 0.6);
    }
  }

  // Lights: brighter and bigger near, fainter far away
  const dots = (flat, color, nearPx, farPx) => {
    ctx.fillStyle = color;
    for (let i = 0; i < flat.length; i += 3) {
      const d = Math.hypot(flat[i], flat[i + 1]);
      if (d < 60) continue;
      const [x, y] = toStrip(flat[i], flat[i + 1], flat[i + 2]);
      const size = d < 800 ? nearPx : farPx;
      ctx.globalAlpha = Math.max(0.3, 1 - d / 7000);
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  };
  dots(scene.streetLights, colors.streetLight, 2, 1.2);
  dots(scene.lights, colors.cityLight, 1.8, 1.1);

  // Buildings, from the farthest
  const roofColor = mix(rgbOf(colors.wallDark), rgbOf(colors.wallLit), 0.32);
  for (const item of items) {
    const t = hazeOf(item.d);
    for (const wall of item.walls) {
      const shade = mix(rgbOf(colors.wallDark), rgbOf(colors.wallLit), 0.1 + 0.6 * wall.light ** 0.8);
      ctx.fillStyle = rgb(mix(shade, haze, t));
      const points = along(wall.a, wall.b, Math.max(2, item.d * 0.02));
      fillShape([
        ...points.map(([x, y]) => toStrip(x, y, item.base)),
        ...points.map(([x, y]) => toStrip(x, y, item.top)).reverse(),
      ]);
      // Some lit windows on the nearer walls (a fixed pattern, not random)
      if (item.d < DETAIL_M) {
        ctx.fillStyle = colors.window;
        const size = item.d < 300 ? 2 : 1;
        const floors = Math.floor((item.top - item.base) / FLOOR_M);
        const panes = Math.floor(wall.length / 4);
        const [mx, my] = [(wall.a[0] + wall.b[0]) / 2, (wall.a[1] + wall.b[1]) / 2];
        for (let floor = 0; floor < floors; floor++) {
          for (let pane = 0; pane < panes; pane++) {
            if (Math.abs(Math.sin(mx * 3.1 + my * 7.7 + pane * 1.9 + floor * 13.3)) > 0.16) continue;
            const f = (pane + 0.5) / panes;
            const [x, y] = toStrip(
              wall.a[0] + (wall.b[0] - wall.a[0]) * f,
              wall.a[1] + (wall.b[1] - wall.a[1]) * f,
              item.base + (floor + 0.5) * FLOOR_M,
            );
            ctx.fillRect(x - size / 2, y - size / 2, size, size);
          }
        }
      }
    }
    if (item.roof) {
      ctx.fillStyle = rgb(mix(roofColor, haze, t));
      const outline = item.points.flatMap((p, i) =>
        along(p, item.points[(i + 1) % item.points.length], Math.max(2, item.d * 0.02))
          .slice(0, -1)
          .map(([x, y]) => toStrip(x, y, item.top)),
      );
      fillShape(outline);
      // A thin edge on the nearer roofs, so each block reads clearly
      const xs = outline.map((p) => p[0]);
      if (item.d < DETAIL_M && Math.max(...xs) - Math.min(...xs) < width / 2) {
        ctx.strokeStyle = colors.edge;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        outline.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  return canvas;
}
