/**
 * Finds which object the user tapped.
 *
 * Every frame, the renderer returns the screen position of everything it
 * drew (the "hits"). A tap looks among them for the best candidate near
 * the finger.
 */

/**
 * Touch radius in CSS pixels. The project doc asks for targets of at least
 * 44 px, so a tap counts if it lands within 22 px of an object.
 */
export const TOUCH_RADIUS_PX = 22;

/** How many pixels of distance one magnitude of brightness is worth. */
const PX_PER_MAGNITUDE = 4;

/**
 * Screen density where only stars down to magnitude 3 can be tapped:
 * a phone (375 px wide) showing 100° of sky has about 3.5 px per degree.
 */
const BASE_PX_PER_DEG = 3.5;

/**
 * Faintest star that can be tapped, given how spread out the sky is on the
 * screen (pixels per degree). When stars are packed together (a phone with
 * the wide default view) only stars down to magnitude 3 count, so there is
 * empty sky to tap to clear the selection. Each time the stars get twice as
 * far apart (zooming in, or a bigger screen like a computer), stars one
 * magnitude fainter become tappable, down to the catalog's limit.
 * The Sun, Moon and planets can always be tapped.
 */
export function selectableMagLimit(pxPerDeg) {
  return Math.min(Math.max(3 + Math.log2(pxPerDeg / BASE_PX_PER_DEG), 3), 6);
}

/**
 * @typedef {object} Hit
 * @property {"star" | "body" | "deepsky"} kind
 * @property {string} id
 * @property {number} x screen position in CSS pixels
 * @property {number} y
 * @property {number} radius drawn radius in CSS pixels
 * @property {number} mag apparent magnitude (lower = brighter)
 */

/**
 * The object the user most likely meant, or null if the tap is in empty sky.
 *
 * Distance and brightness both count: a bright star a bit farther away
 * wins over a faint one right under the finger, because that is usually
 * what people aim for (zoom in to pick faint stars). Distance is measured
 * to the edge of the drawn shape, so tapping anywhere on the Moon picks it.
 *
 * @param {Hit[]} hits
 * @param {{x: number, y: number}} tap
 * @param {{touchRadius?: number, maxStarMag?: number}} [options]
 *   maxStarMag: fainter stars are ignored (see selectableMagLimit)
 * @returns {Hit | null}
 */
export function pickObject(hits, tap, { touchRadius = TOUCH_RADIUS_PX, maxStarMag = Infinity } = {}) {
  let best = null;
  let bestScore = Infinity;

  for (const hit of hits) {
    if (hit.kind === "star" && hit.mag > maxStarMag) continue;
    const distance = Math.max(0, Math.hypot(hit.x - tap.x, hit.y - tap.y) - hit.radius);
    if (distance > touchRadius) continue;

    // Clamp magnitudes so the Sun (−27) and the Moon (−12) don't swallow
    // everything around them: being under the finger still matters.
    const brightness = Math.min(Math.max(hit.mag, -2), 6);
    const score = distance + PX_PER_MAGNITUDE * brightness;
    if (score < bestScore) {
      best = hit;
      bestScore = score;
    }
  }
  return best;
}
