/**
 * Draws the sky: background and stars, using the stereographic projection.
 * The horizon, cardinal points and final star style come in step 11.
 */

import { createSkyContext, starToHorizontal } from "../astro/coordinates.js";
import { fitView } from "./projection.js";

/**
 * Default view, like the mockup: looking east-southeast (NE to S on screen),
 * 100° wide, with the horizon at 82% of the screen height.
 */
export const DEFAULT_VIEW = { azDeg: 112.5, fovDeg: 100, horizonAt: 0.82 };

/**
 * Provisional star size by brightness (brighter = bigger), in CSS pixels.
 * Magnitude −1.4 (Sirius) → about 4 px; magnitude 5 → 0.5 px.
 * The final style is decided in step 11.
 */
function starRadius(mag) {
  return Math.max(0.5, 3.2 - 0.55 * mag);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size in CSS pixels
 * @param {object} scene
 * @param {Array} scene.stars from stars.json
 * @param {Date} scene.date moment to show
 * @param {{latDeg: number, lonDeg: number}} scene.observer
 * @param {{background: string, star: string}} scene.colors
 */
export function drawSky(ctx, size, { stars, date, observer, colors }) {
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, size.width, size.height);

  const sky = createSkyContext(date, observer);
  const frame = fitView(size, DEFAULT_VIEW);

  ctx.fillStyle = colors.star;
  for (const star of stars) {
    const { altDeg, azDeg } = starToHorizontal(star, sky);
    if (altDeg < 0) continue; // below the horizon

    const point = frame.toScreen(altDeg, azDeg);
    if (!point) continue;
    const radius = starRadius(star.mag);
    if (
      point.x < -radius ||
      point.y < -radius ||
      point.x > size.width + radius ||
      point.y > size.height + radius
    ) {
      continue; // off screen
    }

    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
