/**
 * Draws the Moon with its phase: the lit part always faces the Sun.
 *
 * Seen from the Earth, the boundary between light and shadow (the
 * terminator) is half of an ellipse. Its width goes from the full disk
 * radius (new and full Moon) to zero (quarter Moons, where it is a
 * straight line): semi-axis = r · |1 − 2k|, with k the lit fraction.
 *
 * Nothing here is specific to a hemisphere: from Montevideo the waxing
 * Moon is lit on the left (a "C") and from Europe on the right (a "D")
 * only because the Sun is on a different side of the screen.
 */

import { stepTowards } from "../astro/sphere.js";

/**
 * Screen direction from the Moon towards the Sun, as an angle in radians
 * (0 = right, π/2 = down, like the canvas). Follows the great circle from
 * the Moon to the Sun, which is the true direction of the light.
 *
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {{altDeg: number, azDeg: number}} moon
 * @param {{altDeg: number, azDeg: number}} sun
 * @returns {number | null} null if it cannot be drawn
 */
export function brightLimbAngle(frame, moon, sun) {
  const here = frame.toScreen(moon.altDeg, moon.azDeg);
  const towardsSun = stepTowards(moon, sun, 1);
  const there = frame.toScreen(towardsSun.altDeg, towardsSun.azDeg);
  if (!here || !there) return null;
  return Math.atan2(there.y - here.y, there.x - here.x);
}

/**
 * Horizontal semi-axis of the terminator ellipse, for a disk of radius r.
 * k = lit fraction: 0 (new), 0.5 (quarter), 1 (full).
 */
export function terminatorSemiAxis(radius, litFraction) {
  return radius * Math.abs(1 - 2 * litFraction);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x: number, y: number}} center screen position
 * @param {number} radius in CSS pixels
 * @param {number} litFraction 0 to 1
 * @param {number} angle from brightLimbAngle()
 * @param {{lit: string, dark: string}} colors
 */
export function drawMoonPhase(ctx, center, radius, litFraction, angle, colors) {
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(angle); // from here on, +x points towards the Sun

  // The dark part is still faintly visible (earthshine)
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = colors.dark;
  ctx.fill();

  // Lit part: the half disk facing the Sun, then back along the terminator.
  // Crescent (k < 0.5): the terminator bulges into the lit half and cuts it.
  // Gibbous (k > 0.5): it bulges into the dark half and adds to it.
  const semiAxis = terminatorSemiAxis(radius, litFraction);
  const crescent = litFraction < 0.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2, false); // top -> right -> bottom
  ctx.ellipse(0, 0, semiAxis, radius, 0, Math.PI / 2, -Math.PI / 2, crescent);
  ctx.closePath();
  ctx.fillStyle = colors.lit;
  ctx.fill();

  ctx.restore();
}
