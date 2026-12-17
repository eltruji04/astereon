/**
 * How a star looks on screen: its size (from its brightness) and its color
 * (from its B−V color index).
 */

/** Faintest magnitude in the catalog (see scripts/data/build_stars.py). */
const FAINTEST_MAG = 5;

/**
 * Star radius in CSS pixels.
 *
 * - "continuous": grows smoothly with brightness (every magnitude counts).
 * - "steps": a few fixed sizes by magnitude band, like a printed star chart
 *   or the mockup. Easier to read at a glance.
 *
 * Remember: a lower magnitude is brighter. Sirius is −1.4, the faintest
 * stars in the catalog are 5.
 */
export function starRadius(mag, mode = "continuous") {
  if (mode === "steps") {
    if (mag < 0.5) return 3.6;
    if (mag < 1.5) return 2.7;
    if (mag < 2.5) return 2;
    if (mag < 3.5) return 1.4;
    return 0.9;
  }
  return Math.max(0.5, 0.5 + 0.55 * (FAINTEST_MAG - mag));
}

/**
 * Approximate star colors by B−V color index, as seen by the eye.
 * Anchors: Mitchell Charity, "What color are the stars?" (vendian.org),
 * typical B−V for each spectral class (O, B, A, F, G, K, M).
 */
const COLOR_ANCHORS = [
  { bv: -0.3, rgb: [155, 176, 255] }, // O: blue
  { bv: -0.1, rgb: [170, 191, 255] }, // B: blue-white
  { bv: 0.0, rgb: [202, 215, 255] }, // A: white with a blue tint (Sirius, Vega)
  { bv: 0.4, rgb: [248, 247, 255] }, // F: white
  { bv: 0.65, rgb: [255, 244, 234] }, // G: yellowish white (like the Sun)
  { bv: 1.0, rgb: [255, 210, 161] }, // K: orange (Arcturus, Aldebaran)
  { bv: 1.5, rgb: [255, 204, 111] }, // M: orange-red (Betelgeuse, Antares)
];

/**
 * CSS color for a star.
 *
 * @param {number | null} colorIndex B−V; null when the catalog has none
 * @param {number} saturation 0 = always white, 1 = full color from the table
 */
export function starColor(colorIndex, saturation = 1) {
  if (colorIndex === null || colorIndex === undefined || saturation <= 0) {
    return "rgb(255, 255, 255)";
  }
  const first = COLOR_ANCHORS[0];
  const last = COLOR_ANCHORS[COLOR_ANCHORS.length - 1];
  const bv = Math.min(Math.max(colorIndex, first.bv), last.bv);

  // Linear interpolation between the two anchors around this B−V
  let i = 0;
  while (COLOR_ANCHORS[i + 1].bv < bv) i += 1;
  const a = COLOR_ANCHORS[i];
  const b = COLOR_ANCHORS[i + 1];
  const t = (bv - a.bv) / (b.bv - a.bv);

  const rgb = a.rgb.map((value, channel) => {
    const colored = value + (b.rgb[channel] - value) * t;
    // Mix with white: lower saturation = softer color
    return Math.round(255 + (colored - 255) * saturation);
  });
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}
