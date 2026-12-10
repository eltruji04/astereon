/**
 * Draws the Sun, the Moon and the planets on the sky.
 * Positions come from src/astro/solarSystem.js.
 */

import { brightLimbAngle, drawMoonPhase } from "./moonPhase.js";
import { radiusForAngle } from "./projection.js";
import { starRadius } from "./starStyle.js";

/** Apparent radius of the Sun and the Moon: about 0.27° (both ~0.5° wide). */
const DISK_RADIUS_DEG = 0.27;

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {Array<{id: string, altDeg: number, azDeg: number, mag: number}>} bodies
 * @param {object} style SKY_STYLE.bodies
 * @param {Record<string, string>} names display names from i18n
 * @param {object} [options]
 * @param {string | null} [options.selectedId] selected body: its name goes in the selection instead
 * @param {boolean} [options.showNames] write each body's name next to it
 * @param {boolean} [options.belowHorizon] also draw bodies below the horizon
 *   (when the landscape is hidden)
 * @param {(altDeg: number, azDeg: number) => boolean} [options.isHidden] true for
 *   a position behind the landscape (step 20)
 * @returns {import("../ui/picking.js").Hit[]} where each body was drawn
 */
export function drawBodies(ctx, size, frame, bodies, style, names, options = {}) {
  const { selectedId = null, showNames = true, belowHorizon = false, isHidden = null } = options;
  const realDiskRadius = frame.scale * radiusForAngle(DISK_RADIUS_DEG);
  const hits = [];
  ctx.save();

  for (const body of bodies) {
    const isDisk = body.id === "Sun" || body.id === "Moon";
    const radius = isDisk
      ? Math.max(realDiskRadius, style.minDiskRadius)
      : Math.max(starRadius(body.mag) + 0.8, 2.2);

    // Skip it once the whole disk or dot is below the horizon
    if (body.altDeg < -1 && !belowHorizon) continue;
    // Behind a building: hidden once its top edge (a disk's radius above its center) is covered
    if (isHidden && isHidden(body.altDeg + (isDisk ? 0.27 : 0), body.azDeg) && body.altDeg > 0) continue;
    const point = frame.toScreen(body.altDeg, body.azDeg);
    if (!point) continue;
    if (point.x < -50 || point.y < -50 || point.x > size.width + 50 || point.y > size.height + 50) {
      continue;
    }

    const color = style.colors[body.id];

    if (body.id === "Sun") {
      const glow = ctx.createRadialGradient(point.x, point.y, radius, point.x, point.y, radius * 3);
      glow.addColorStop(0, style.sunGlow);
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(point.x - radius * 3, point.y - radius * 3, radius * 6, radius * 6);
    }

    const sun = bodies.find((b) => b.id === "Sun");
    const moonAngle = body.id === "Moon" && sun ? brightLimbAngle(frame, body, sun) : null;

    if (moonAngle !== null) {
      drawMoonPhase(ctx, point, radius, body.phaseFraction, moonAngle, {
        lit: color,
        dark: style.moonDark,
      });
    } else {
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }

    if (showNames && body.id !== selectedId) {
      ctx.font = style.label.font;
      ctx.fillStyle = style.label.color;
      ctx.textBaseline = "middle";
      ctx.fillText(names[body.id], point.x + radius + style.label.gap, point.y);
    }

    hits.push({
      kind: "body",
      id: body.id,
      x: point.x,
      y: point.y,
      radius,
      mag: body.mag,
      name: names[body.id],
    });
  }

  ctx.restore();
  return hits;
}
