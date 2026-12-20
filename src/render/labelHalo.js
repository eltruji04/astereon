/**
 * Names on the sky with a dark edge around their letters, so they still read
 * over crowded parts (star clusters, the Milky Way, the night's trails). On
 * empty sky the edge is darker than the background by little and goes
 * unnoticed.
 */

/** Width of the dark edge, in CSS px (half of it falls outside the letters). */
export const HALO_WIDTH_PX = 3;

/**
 * Writes `text` at (x, y) with the context's font, alignment and fill, after
 * a dark edge of color `halo` (none if `halo` is missing).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {string} [halo] a CSS color, from the label's style
 */
export function fillLabel(ctx, text, x, y, halo) {
  if (halo) {
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineWidth = HALO_WIDTH_PX;
    ctx.strokeStyle = halo;
    ctx.strokeText(text, x, y);
    ctx.restore();
  }
  ctx.fillText(text, x, y);
}

/**
 * Above this Sun altitude the sky is still light (blue by day, the first
 * part of twilight) and a dark edge would look like an outline drawn around
 * the names: they go without it. Below it, the sky is dark enough.
 */
export const LABEL_HALO_MAX_SUN_ALT_DEG = -6;

/**
 * The same sky style with no dark edge on any name, for a light sky.
 *
 * @param {object} style SKY_STYLE or NIGHT_SKY_STYLE (src/render/theme.js)
 * @returns {object}
 */
export function withoutLabelHalos(style) {
  const plain = (label) => ({ ...label, halo: null });
  return {
    ...style,
    bodies: {
      ...style.bodies,
      label: plain(style.bodies.label),
      moons: { ...style.bodies.moons, label: plain(style.bodies.moons.label) },
    },
    constellations: { ...style.constellations, label: plain(style.constellations.label) },
    deepSky: { ...style.deepSky, label: plain(style.deepSky.label) },
    satellites: { ...style.satellites, label: plain(style.satellites.label) },
  };
}
