/**
 * Visual style of the sky, chosen in step 11 ("Mezcla"): soft real star
 * colors with a glow on the brightest ones, and the visual guide's violet
 * accent on the horizon and the cardinal points. The other options compared
 * were "Boceto" (white stars in fixed sizes) and "Natural" (full colors,
 * no violet).
 *
 * The red night mode (step 19) will add a second style next to this one.
 * Background and violet match the CSS variables in src/styles/main.css.
 */

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

export const SKY_STYLE = {
  background: "#0b0e1a",
  star: {
    sizes: "continuous", // see starRadius() in starStyle.js
    saturation: 0.45, // 0 = all white, 1 = full color
    halo: true, // soft glow around stars brighter than magnitude 1.5
  },
  horizon: {
    ground: "#0d1020",
    groundBottom: "#05060c",
    line: "rgba(139, 92, 246, 0.85)",
    lineWidth: 1.5,
    glow: "rgba(139, 92, 246, 0.12)",
  },
  cardinals: { color: "#a78bfa", font: `600 15px ${FONT}`, offset: 22 },
};
