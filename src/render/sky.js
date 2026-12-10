/**
 * Draws the sky: background, stars, Sun, Moon and planets, ground, horizon
 * and cardinal points, using the stereographic projection.
 */

import { createSkyContext, starToHorizontal } from "../astro/coordinates.js";
import { drawBodies } from "./bodies.js";
import { drawCardinals, drawGround } from "./horizon.js";
import { fitView } from "./projection.js";
import { starColor, starRadius } from "./starStyle.js";

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size in CSS pixels
 * @param {object} scene
 * @param {Array} scene.stars from stars.json
 * @param {Array} scene.bodies Sun, Moon and planets from solarSystemPositions()
 * @param {Date} scene.date moment to show
 * @param {{latDeg: number, lonDeg: number}} scene.observer
 * @param {{azDeg: number, altDeg: number, fovDeg: number}} scene.view where we look
 * @param {object} scene.style colors and sizes (see src/render/theme.js)
 * @param {{cardinals: string[], bodies: Record<string, string>}} scene.texts from i18n
 */
export function drawSky(ctx, size, { stars, bodies, date, observer, view, style, texts }) {
  ctx.fillStyle = style.background;
  ctx.fillRect(0, 0, size.width, size.height);

  const sky = createSkyContext(date, observer);
  const frame = fitView(size, view);

  for (const star of stars) {
    const { altDeg, azDeg } = starToHorizontal(star, sky);
    if (altDeg < 0) continue; // below the horizon

    const point = frame.toScreen(altDeg, azDeg);
    if (!point) continue;
    const radius = starRadius(star.mag, style.star.sizes);
    const reach = radius * (style.star.halo ? 4 : 1);
    if (
      point.x < -reach ||
      point.y < -reach ||
      point.x > size.width + reach ||
      point.y > size.height + reach
    ) {
      continue; // off screen
    }

    const color = starColor(star.colorIndex, style.star.saturation);

    // Soft glow around the brightest stars
    if (style.star.halo && star.mag < 1.5) {
      const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, reach);
      glow.addColorStop(0, color.replace("rgb", "rgba").replace(")", ", 0.35)"));
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(point.x - reach, point.y - reach, reach * 2, reach * 2);
    }

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBodies(ctx, size, frame, bodies, style.bodies, texts.bodies);
  drawGround(ctx, size, frame, style.horizon);
  drawCardinals(ctx, size, frame, texts.cardinals, style.cardinals);
}
