/**
 * Loads the map of artificial sky brightness (step 48),
 * public/data/lightpollution.png, made by scripts/data/build_lightpollution.py
 * from the New World Atlas of Artificial Night Sky Brightness (Falchi et
 * al. 2016, CC BY-NC 4.0). Read through a canvas, like the Milky Way's map.
 */

import { lightMapFromPixels } from "../astro/lightPollution.js";

export async function loadLightMap() {
  const response = await fetch(`${import.meta.env.BASE_URL}data/lightpollution.png`);
  if (!response.ok) throw new Error(`Could not load lightpollution.png (HTTP ${response.status})`);
  const bitmap = await createImageBitmap(await response.blob(), {
    // The values are data, not colors: no color conversion
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const canvas = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close?.();
  return lightMapFromPixels(ctx.getImageData(0, 0, canvas.width, canvas.height));
}
