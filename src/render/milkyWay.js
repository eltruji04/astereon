/**
 * Draws the Milky Way: a faint glow,
 * brighter where the Milky Way is denser, and on top thousands of tiny
 * points, more where it is brighter (see starDust in src/astro/milkyWay.js).
 * The dots suggest the countless stars too faint to see one by one, closer
 * to what the eye sees than the flat bands of an atlas.
 *
 * The glow is computed like the sky's color (src/render/skyColor.js): on a
 * grid of one point every few pixels, each turned back from the screen to a
 * direction in the sky, then to J2000, where the map is read; the small
 * picture is then stretched smoothly over the screen.
 */

import { MILKY_WAY_LEVELS, sampleMilkyWay } from "../astro/milkyWay.js";

let scratch = null; // the small canvas of the grid, reused every frame

/**
 * How visible the Milky Way is (0 to 1): it needs a really dark sky.
 *
 * - The Sun: it starts to show when stars of magnitude 5 do (the Sun about
 *   15° below the horizon, see starLimitMag) and is complete when every
 *   star is (−18°, the end of astronomical twilight).
 * - The Moon: moonlight hides it more than the stars. Above the horizon
 *   (fully from 6° up), the Moon dims it by up to 80 % when full, in
 *   proportion to how much of it is lit.
 *
 * An approximation of the app's own, not a measurement.
 *
 * @param {number} limitMag faintest magnitude shown (Infinity with the sky's color off)
 * @param {{altDeg: number, phaseFraction: number} | null} moon
 */
export function milkyWayVisibility(limitMag, moon) {
  const bySun = Math.min(1, Math.max(0, (limitMag - 5) / 2));
  if (!moon) return bySun;
  const up = Math.min(1, Math.max(0, moon.altDeg / 6));
  return bySun * (1 - 0.8 * moon.phaseFraction * up);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size in CSS pixels
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {{map: import("../astro/milkyWay.js").MilkyWayMap, dust: ReturnType<typeof import("../astro/milkyWay.js").starDust>}} milkyWay
 * @param {ReturnType<typeof import("../astro/milkyWay.js").j2000Axes>} axes
 * @param {object} style style.milkyWay from theme.js
 * @param {number} visibility from milkyWayVisibility()
 */
export function drawMilkyWay(ctx, size, frame, milkyWay, axes, style, visibility) {
  if (visibility <= 0) return;
  const [ax, ay, az] = axes;
  const { forward, right, up } = frame.view;
  const [red, green, blue] = style.color;

  // The glow, on a grid
  scratch ??= globalThis.document?.createElement("canvas") ?? null;
  if (scratch) {
    const step = style.gridPx;
    const columns = Math.ceil(size.width / step) + 1;
    const rows = Math.ceil(size.height / step) + 1;
    if (scratch.width !== columns || scratch.height !== rows) Object.assign(scratch, { width: columns, height: rows });
    const small = scratch.getContext("2d");
    const image = small.createImageData(columns, rows);
    const strength = style.glowAlpha * visibility * 255;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        // Inverse stereographic projection, as in drawSkyBackground
        const x = (i * step - size.width / 2) / frame.scale;
        const y = (size.height / 2 - j * step) / frame.scale;
        const rho = Math.hypot(x, y);
        const c = 2 * Math.atan(rho / 2);
        const k = rho > 0 ? Math.sin(c) / rho : 0;
        const cosC = Math.cos(c);
        const hx = forward[0] * cosC + (right[0] * x + up[0] * y) * k;
        const hy = forward[1] * cosC + (right[1] * x + up[1] * y) * k;
        const hz = forward[2] * cosC + (right[2] * x + up[2] * y) * k;
        // To J2000: three dot products with the axes
        const jx = ax[0] * hx + ax[1] * hy + ax[2] * hz;
        const jy = ay[0] * hx + ay[1] * hy + ay[2] * hz;
        const jz = az[0] * hx + az[1] * hy + az[2] * hz;
        const raDeg = (Math.atan2(jy, jx) * 180) / Math.PI;
        const decDeg = (Math.asin(Math.max(-1, Math.min(1, jz))) * 180) / Math.PI;
        const value = sampleMilkyWay(milkyWay.map, "glow", raDeg, decDeg) / MILKY_WAY_LEVELS;
        const o = (j * columns + i) * 4;
        image.data[o] = red;
        image.data[o + 1] = green;
        image.data[o + 2] = blue;
        image.data[o + 3] = value > 0 ? Math.round(strength * value ** style.glowExponent) : 0;
      }
    }
    small.putImageData(image, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(scratch, 0, 0, columns * step, rows * step);
    ctx.restore();
  }

  // The dust: only points in front of the viewer and on the screen. A
  // point is skipped early if it is farther from the center of the view
  // than the screen's corner (plus a margin)
  const cornerAngle = 2 * Math.atan(Math.hypot(size.width, size.height) / 2 / frame.scale / 2);
  const minForward = Math.cos(Math.min(Math.PI * 0.95, cornerAngle + 0.05));
  const paths = style.dust.map(() => new Path2D());
  const { vectors, brightness } = milkyWay.dust;
  for (let n = 0; n < brightness.length; n++) {
    const a = vectors[3 * n];
    const b = vectors[3 * n + 1];
    const c = vectors[3 * n + 2];
    // From J2000 to the observer's frame: a · x-axis + b · y-axis + c · z-axis
    const hx = a * ax[0] + b * ay[0] + c * az[0];
    const hy = a * ax[1] + b * ay[1] + c * az[1];
    const hz = a * ax[2] + b * ay[2] + c * az[2];
    const z = hx * forward[0] + hy * forward[1] + hz * forward[2];
    if (z < minForward) continue;
    const k = 2 / (1 + z);
    const sx = size.width / 2 + k * (hx * right[0] + hy * right[1] + hz * right[2]) * frame.scale;
    const sy = size.height / 2 - k * (hx * up[0] + hy * up[1] + hz * up[2]) * frame.scale;
    if (sx < 0 || sy < 0 || sx > size.width || sy > size.height) continue;
    const dot = style.dust[brightness[n]].size;
    paths[brightness[n]].rect(sx - dot / 2, sy - dot / 2, dot, dot);
  }
  paths.forEach((path, b) => {
    ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${+(style.dust[b].alpha * visibility).toFixed(3)})`;
    ctx.fill(path);
  });
}
