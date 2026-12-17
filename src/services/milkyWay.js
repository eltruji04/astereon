/**
 * Loads the Milky Way map (step 47), public/data/milkyway.png, made by
 * scripts/data/build_milkyway.py. The picture is read through a canvas to get
 * its pixel values (see milkyWayFromPixels in src/astro/milkyWay.js), and
 * the star dust is scattered once.
 */

import { milkyWayFromPixels, starDust } from "../astro/milkyWay.js";

export async function loadMilkyWay() {
  const response = await fetch(`${import.meta.env.BASE_URL}data/milkyway.png`);
  if (!response.ok) throw new Error(`Could not load milkyway.png (HTTP ${response.status})`);
  const bitmap = await createImageBitmap(await response.blob(), {
    // The values are data, not colors: no color conversion
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const canvas = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close?.();
  const map = milkyWayFromPixels(ctx.getImageData(0, 0, canvas.width, canvas.height));
  return { map, dust: starDust(map) };
}
