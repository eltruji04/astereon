/**
 * The city's glow (step 48, style "C", chosen by Santiago): a gray haze
 * that grows towards the horizon, stronger the brighter the sky. Painted on
 * a coarse grid and stretched, like the sky's color. How it looks is the
 * app's own choice (the atlas only gives the brightness straight up).
 */

let scratch = null;

/**
 * How strong the haze is: 0 under a natural sky (22 mag/arcsec²), 1 from
 * 18 mag/arcsec² (a big city's centre) on.
 *
 * @param {number} skyMag mag/arcsec² straight up
 */
export function cityGlowStrength(skyMag) {
  return Math.min(1, Math.max(0, (22 - skyMag) / 4));
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {number} strength 0 (dark sky) to 1 (city centre)
 * @param {{color: number[], zenithAlpha: number, horizonAlpha: number, power: number, gridPx: number}} style
 */
export function drawCityGlow(ctx, size, frame, strength, style) {
  if (strength <= 0) return;
  scratch ??= globalThis.document?.createElement("canvas") ?? null;
  if (!scratch) return;
  const step = style.gridPx;
  const columns = Math.ceil(size.width / step) + 1;
  const rows = Math.ceil(size.height / step) + 1;
  if (scratch.width !== columns || scratch.height !== rows) Object.assign(scratch, { width: columns, height: rows });
  const small = scratch.getContext("2d");
  const image = small.createImageData(columns, rows);
  const { forward, right, up } = frame.view;
  const [red, green, blue] = style.color;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const x = (i * step - size.width / 2) / frame.scale;
      const y = (size.height / 2 - j * step) / frame.scale;
      const rho = Math.hypot(x, y);
      const c = 2 * Math.atan(rho / 2);
      const k = rho > 0 ? Math.sin(c) / rho : 0;
      const dz = forward[2] * Math.cos(c) + (right[2] * x + up[2] * y) * k; // sine of the altitude
      const low = (1 - Math.min(1, Math.max(0, dz))) ** style.power; // 1 at the horizon, 0 straight up
      const alpha = strength * (style.zenithAlpha + (style.horizonAlpha - style.zenithAlpha) * low);
      const o = (j * columns + i) * 4;
      image.data[o] = red;
      image.data[o + 1] = green;
      image.data[o + 2] = blue;
      image.data[o + 3] = Math.round(255 * Math.min(1, alpha));
    }
  }
  small.putImageData(image, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(scratch, 0, 0, columns * step, rows * step);
  ctx.restore();
}
