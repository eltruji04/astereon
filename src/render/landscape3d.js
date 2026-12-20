/**
 * The 3D landscape: the Rambla del Parque Rodó with the Facultad
 * de Ingeniería behind, seen from the Rambla Wilson. The model comes from
 * OpenStreetMap through scripts/data/build_landscape.py (buildings, trees and
 * the kind of ground around), in meters east (x) and north (y) of the
 * viewpoint.
 *
 * Drawing thousands of walls on every frame would be too slow on a phone.
 * So the scene is drawn once into a "panorama": a strip covering the whole
 * 360°, where x is the azimuth and y the altitude (like a panoramic
 * photo). Then, on every frame, drawPanorama() only places thin vertical
 * columns of that strip where the projection puts them on the sky.
 *
 * Seen from the viewpoint, a point at horizontal distance d and height z
 * is at
 *   azimuth  = atan2(x, y)            (0° north, 90° east)
 *   altitude = atan2(z − eye, d)      (negative below the horizon)
 */

import { DEG_TO_RAD, RAD_TO_DEG } from "../astro/angles.js";

/** Eye height of a person standing on the rambla. */
export const EYE_HEIGHT_M = 1.6;

/** Height of one floor, as in scripts/data/build_landscape.py. */
const FLOOR_M = 3.2;

/** The panorama strip: pixels per degree, and the altitudes it covers. */
export const PANORAMA = {
  pxPerDeg: 16,
  topAltDeg: 18, // Torre Patria reaches 12.7°, and the nearest park trees about 15.6°
  bottomAltDeg: -9, // the ground about 10 m away
};

/**
 * Most degrees of altitude placed with one straight stretch: the
 * projection curves, so a taller strip is placed in several pieces.
 */
const BAND_DEG = 27;

/**
 * The panorama strip for a scene: the Parque Rodó fits in PANORAMA, but
 * towers right behind a viewpoint can rise up to about 60° (they did on the
 * Rambla de Pocitos, a landscape the app had until December 2026). Then
 * the strip goes 2° above the highest point of
 * the skyline, with fewer pixels per degree so it does not use too much
 * memory on a phone (16 px per degree up to 60° would be 27 MB per color style).
 *
 * @param {{altDeg: number[]}} skyline from skylineOf()
 * @returns {{pxPerDeg: number, topAltDeg: number, bottomAltDeg: number}}
 */
export function panoramaLayout(skyline) {
  const highest = Math.max(...skyline.altDeg);
  if (highest < PANORAMA.topAltDeg - 1) return PANORAMA;
  return { pxPerDeg: 10, topAltDeg: Math.min(Math.ceil(highest) + 2, 89), bottomAltDeg: PANORAMA.bottomAltDeg };
}

/** Width of each column placed on the sky, in degrees of azimuth. */
const COLUMN_DEG = 0.5;
/** Ground kinds in the data file. */
const GROUND_KINDS = { 1: "water", 2: "sand", 3: "green", 4: "road" };

/** Azimuth and altitude (degrees) of a point of the model. */
export function directionOf(x, y, z) {
  const distance = Math.max(Math.hypot(x, y), 0.5);
  return {
    azDeg: (Math.atan2(x, y) * RAD_TO_DEG + 360) % 360,
    altDeg: Math.atan2(z - EYE_HEIGHT_M, distance) * RAD_TO_DEG,
  };
}

/** Altitude at which flat ground r meters away is seen (always below the horizon). */
export function groundAltDeg(r) {
  return -Math.atan(EYE_HEIGHT_M / r) * RAD_TO_DEG;
}

/**
 * The walls we can see, and the trees, ordered from farthest to nearest:
 * drawing in that order lets near things cover far ones (the "painter's
 * algorithm").
 *
 * A wall faces outward from its building; we only see it if it faces us
 * (the others are behind the building).
 *
 * @param {{buildings: Array<{h: number, b: number, p: number[][]}>, trees: number[][]}} scene
 * @param {number} lightAzDeg direction the light comes from, for the shading
 * @returns {Array<object>} walls {kind, d, a, b, top, base, light, fing} and trees {kind, d, x, y, h}
 */
export function sceneItems(scene, lightAzDeg) {
  const light = [Math.sin(lightAzDeg * DEG_TO_RAD), Math.cos(lightAzDeg * DEG_TO_RAD)];
  const items = [];
  for (const building of scene.buildings) {
    const points = building.p;
    // Signed area: positive when the outline goes counterclockwise
    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      area += ax * by - bx * ay;
    }
    const sign = area > 0 ? 1 : -1;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const length = Math.hypot(ex, ey);
      if (length < 0.5) continue;
      // Outward normal of the wall
      const nx = (sign * ey) / length;
      const ny = (-sign * ex) / length;
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      if (nx * mx + ny * my >= 0) continue; // it faces away from us
      items.push({
        kind: "wall",
        d: Math.hypot(mx, my),
        a,
        b,
        top: building.h,
        base: building.b,
        light: Math.max(0, nx * light[0] + ny * light[1]),
        fing: building.fing === true,
      });
    }
  }
  for (const [x, y, h] of scene.trees) items.push({ kind: "tree", d: Math.hypot(x, y), x, y, h });
  return items.sort((u, v) => v.d - u.d);
}

/** Points along a straight line, every `step` meters (so it bends like it should on screen). */
function along(a, b, step) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
}

/** Tree canopy: a circle around 62% of the tree's height, reaching its top. */
function canopy(tree) {
  const center = directionOf(tree.x, tree.y, tree.h * 0.62);
  const top = directionOf(tree.x, tree.y, tree.h);
  return { center, radiusDeg: top.altDeg - center.altDeg };
}

/**
 * The skyline: for every half degree of azimuth, the altitude of the
 * highest thing there (wall tops and treetops). Used to hide the stars
 * and planets that are behind the landscape, exactly where it is drawn.
 *
 * @returns {{stepDeg: number, altDeg: number[]}}
 */
export function skylineOf(items) {
  const step = 0.5;
  const alt = new Array(360 / step).fill(0);
  const raise = (azDeg, altDeg) => {
    const i = Math.round(azDeg / step) % alt.length;
    if (altDeg > alt[i]) alt[i] = altDeg;
  };
  for (const item of items) {
    if (item.kind === "wall") {
      for (const [x, y] of along(item.a, item.b, Math.max(1, item.d * 0.005))) {
        const { azDeg, altDeg } = directionOf(x, y, item.top);
        raise(azDeg, altDeg);
      }
    } else {
      const { center, radiusDeg } = canopy(item);
      const halfWidth = radiusDeg * 1.1;
      for (let dAz = -halfWidth; dAz <= halfWidth; dAz += step / 2) {
        const altDeg = center.altDeg + radiusDeg * Math.sqrt(Math.max(0, 1 - (dAz / halfWidth) ** 2));
        raise((center.azDeg + dAz + 360) % 360, altDeg);
      }
    }
  }
  return { stepDeg: step, altDeg: alt.map((a) => Math.round(a * 100) / 100) };
}

/**
 * Draws the whole scene into a new panorama strip (done once, and again
 * if the colors change, for night mode).
 *
 * @param {object} scene from landscape-fing.json
 * @param {Array<object>} items from sceneItems()
 * @param {object} colors SKY_STYLE.landscape (or the night version)
 * @param {(width: number, height: number) => HTMLCanvasElement} createCanvas
 * @param {{pxPerDeg: number, topAltDeg: number, bottomAltDeg: number}} [layout] from panoramaLayout()
 * @returns {HTMLCanvasElement} with its layout attached, for drawPanorama()
 */
export function buildPanorama(scene, items, colors, createCanvas, layout = PANORAMA) {
  const { pxPerDeg, topAltDeg, bottomAltDeg } = layout;
  const width = 360 * pxPerDeg;
  const height = (topAltDeg - bottomAltDeg) * pxPerDeg;
  const canvas = createCanvas(width, height);
  canvas.layout = layout;
  const ctx = canvas.getContext("2d");
  const X = (azDeg) => azDeg * pxPerDeg;
  const Y = (altDeg) => (topAltDeg - altDeg) * pxPerDeg;
  const toStrip = (x, y, z) => {
    const { azDeg, altDeg } = directionOf(x, y, z);
    return [X(azDeg), Y(altDeg)];
  };
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

  // A shape that crosses north (x jumps from the right end to the left)
  // is moved to one side and drawn twice, so it shows on both ends
  const fillShape = (points) => {
    const xs = points.map((p) => p[0]);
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

  // Ground: plain land, then the rings of water, sand, green and streets.
  // Drawn apart and copied with a very light blur, so the edges of the grid
  // pieces (streets, beach) look smooth instead of like small stairs.
  // Browsers without canvas filters just skip the blur.
  const groundCanvas = createCanvas(width, height);
  const ground = groundCanvas.getContext("2d");
  ground.fillStyle = colors.land;
  ground.fillRect(0, Y(0), width, height - Y(0));
  scene.ground.forEach((runs, k) => {
    const top = Y(groundAltDeg(scene.rings[k + 1]));
    const bottom = Y(groundAltDeg(scene.rings[k]));
    for (const [fromDeg, toDeg, kind] of runs) {
      ground.fillStyle = colors[GROUND_KINDS[kind]];
      ground.fillRect(X(fromDeg), top, X(toDeg) - X(fromDeg), bottom - top + 0.5);
    }
  });
  ctx.save();
  ctx.filter = "blur(1.2px)";
  ctx.drawImage(groundCanvas, 0, 0);
  ctx.restore();

  /** A band of the wall between two heights, as a shape on the strip. */
  const band = (points, fromZ, toZ) => [
    ...points.map(([x, y]) => toStrip(x, y, fromZ)),
    ...points.map(([x, y]) => toStrip(x, y, toZ)).reverse(),
  ];

  /**
   * The Facultad's facade, like in the photos: on each floor a concrete
   * band and a ribbon of windows (some lit), and a ground floor on pilotis
   * (a dark open space with columns).
   */
  function drawFingFacade(item, points) {
    const floors = Math.round((item.top - item.base) / FLOOR_M);
    if (floors < 1) return;
    // Ground floor on pilotis (only on the parts standing on the ground)
    if (item.base === 0 && floors >= 2) {
      ctx.fillStyle = colors.fingPilotis;
      fillShape(band(points, 0, FLOOR_M * 0.9));
      ctx.strokeStyle = rgb(colors.fingLit);
      ctx.lineWidth = 1;
      for (const [x, y] of along(points[0], points.at(-1), 6)) {
        const [cx, bottom] = toStrip(x, y, 0);
        const [, top] = toStrip(x, y, FLOOR_M * 0.9);
        ctx.beginPath();
        ctx.moveTo(cx, bottom);
        ctx.lineTo(cx, top);
        ctx.stroke();
      }
    }
    // A ribbon of windows on each floor above
    const firstFloor = item.base === 0 && floors >= 2 ? 1 : 0;
    for (let floor = firstFloor; floor < floors; floor++) {
      const z = item.base + floor * FLOOR_M;
      ctx.fillStyle = colors.fingGlass;
      fillShape(band(points, z + FLOOR_M * 0.3, z + FLOOR_M * 0.8));
      // Some windows lit along the ribbon (a fixed pattern, not random)
      ctx.fillStyle = colors.fingWindow;
      const panes = along(points[0], points.at(-1), 2.5);
      for (let i = 0; i < panes.length - 1; i++) {
        const [x, y] = panes[i];
        if (Math.abs(Math.sin(x * 1.7 + y * 2.9 + floor * 5.3)) > 0.25) continue;
        fillShape(band([panes[i], panes[i + 1]], z + FLOOR_M * 0.35, z + FLOOR_M * 0.75));
      }
    }
  }

  // Walls and trees, farthest first
  for (const item of items) {
    const haze = Math.min(1, item.d / 1800) * 0.75; // far things fade into the night
    if (item.kind === "wall") {
      const points = along(item.a, item.b, Math.max(2, item.d * 0.02));
      const outline = [
        ...points.map(([x, y]) => toStrip(x, y, item.base)),
        ...points.map(([x, y]) => toStrip(x, y, item.top)).reverse(),
      ];
      const [dark, lit] = item.fing ? [colors.fingDark, colors.fingLit] : [colors.wallDark, colors.wallLit];
      const shade = mix(dark, lit, 0.1 + 0.9 * item.light ** 0.8);
      ctx.fillStyle = rgb(mix(shade, colors.haze, haze));
      fillShape(outline);
      if (item.fing) drawFingFacade(item, points);

      // Thin lines on the roof edge and one corner, so each volume reads clearly
      if (item.d < 1200) {
        const [ax, ay] = toStrip(item.a[0], item.a[1], item.top);
        const [bx, by] = toStrip(item.b[0], item.b[1], item.top);
        const [, aBase] = toStrip(item.a[0], item.a[1], item.base);
        if (Math.abs(bx - ax) < width / 2) {
          ctx.strokeStyle = colors.edge;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ax, aBase);
          ctx.lineTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }

      // Some lit windows on tall, near walls: one row per floor
      if (!item.fing && item.d < 700 && item.top > 9) {
        ctx.fillStyle = colors.window;
        const size = Math.max(1.5, Math.min(4, 900 / item.d));
        for (let floor = 1; floor < Math.floor(item.top / 3.2); floor++) {
          for (const [x, y] of points) {
            if (Math.abs(Math.sin(x * 3.1 + y * 7.7 + floor * 13.3)) > 0.3) continue;
            const [sx, sy] = toStrip(x, y, floor * 3.2 + 1.2);
            ctx.fillRect(sx, sy, size, size * 1.3);
          }
        }
      }
    } else {
      const [cx, cy] = toStrip(item.x, item.y, item.h * 0.62);
      const [, topY] = toStrip(item.x, item.y, item.h);
      const [, footY] = toStrip(item.x, item.y, 0);
      const r = Math.max(1, cy - topY);
      ctx.fillStyle = ctx.strokeStyle = rgb(mix(colors.tree, colors.haze, haze));
      ctx.lineWidth = Math.max(1, r * 0.18);
      const shifts = cx < r * 2 ? [0, width] : cx > width - r * 2 ? [0, -width] : [0];
      for (const shift of shifts) {
        ctx.beginPath();
        ctx.moveTo(cx + shift, footY);
        ctx.lineTo(cx + shift, cy);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx + shift, cy, r * 1.1, r, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return canvas;
}

/**
 * Places the panorama on the sky: one thin column every half degree, each
 * stretched between where the projection puts its top, bottom and side.
 * A strip taller than BAND_DEG (tall towers close by) is placed in several pieces per
 * column, each with its own stretch, so it follows the projection's curve.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {HTMLCanvasElement} panorama from buildPanorama()
 */
export function drawPanorama(ctx, size, frame, panorama) {
  const { pxPerDeg, topAltDeg, bottomAltDeg } = panorama.layout ?? PANORAMA;
  const columnPx = COLUMN_DEG * pxPerDeg;
  // Columns behind our back are projected very far and would be stretched across the screen
  const tooLong = 3 * Math.max(size.width, size.height);
  // Pieces from the top down, each at most BAND_DEG tall
  const bandCount = Math.ceil((topAltDeg - bottomAltDeg) / BAND_DEG);
  const bandDeg = (topAltDeg - bottomAltDeg) / bandCount;

  for (let azDeg = 0; azDeg < 360; azDeg += COLUMN_DEG) {
    for (let band = 0; band < bandCount; band++) {
      const upperDeg = topAltDeg - band * bandDeg;
      const lowerDeg = upperDeg - bandDeg;
      const top = frame.toScreen(upperDeg, azDeg);
      const bottom = frame.toScreen(lowerDeg, azDeg);
      const side = frame.toScreen(upperDeg, azDeg + COLUMN_DEG);
      if (!top || !bottom || !side) continue;
      const xs = [top.x, bottom.x, side.x];
      if (Math.max(...xs) < -20 || Math.min(...xs) > size.width + 20) continue;
      if (Math.max(top.y, bottom.y) < -20 || Math.min(top.y, bottom.y) > size.height + 20) continue;
      if (Math.hypot(bottom.x - top.x, bottom.y - top.y) > tooLong) continue;
      if (Math.hypot(side.x - top.x, side.y - top.y) > size.width) continue;

      const height = bandDeg * pxPerDeg;
      ctx.save();
      ctx.transform(
        (side.x - top.x) / columnPx,
        (side.y - top.y) / columnPx,
        (bottom.x - top.x) / height,
        (bottom.y - top.y) / height,
        top.x,
        top.y,
      );
      // A little wider than the column (and taller than the piece), so no thin gaps show
      const extra = band < bandCount - 1 ? 0.6 : 0;
      ctx.drawImage(panorama, azDeg * pxPerDeg, band * height, columnPx, height, 0, 0, columnPx + 0.6, height + extra);
      ctx.restore();
    }
  }
}
