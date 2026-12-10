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

// Same font as the rest of the interface (see --font-sans in src/styles/main.css)
export const FONT = "'Inter Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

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
  bodies: {
    // Soft versions of each planet's real tint
    colors: {
      Sun: "#ffd66b",
      Moon: "#e8eaf2",
      Mercury: "#d9d2c5",
      Venus: "#fff3d6",
      Mars: "#ffb08a",
      Jupiter: "#f3dcc0",
      Saturn: "#f0dca0",
    },
    // Dark side of the Moon: faintly visible, like earthshine
    moonDark: "rgba(232, 234, 242, 0.10)",
    // The real Sun and Moon are only ~0.5° wide: drawn bigger to be visible
    minDiskRadius: 9,
    label: { color: "#9aa0b8", font: `500 12px ${FONT}`, gap: 6 },
  },
  // Names of the brightest stars, when the "names" layer is on (step 18)
  starNames: { maxMag: 1.5, color: "rgba(154, 160, 184, 0.75)" },
  // Ring around the tapped object (like the mockup)
  selection: {
    ring: "#8b5cf6",
    outerRing: "rgba(139, 92, 246, 0.35)",
    gap: 7, // space between the object and the ring
    minRadius: 14,
    label: {
      font: `600 13px ${FONT}`,
      color: "#e8eaf2",
      background: "rgba(43, 31, 84, 0.92)",
      border: "rgba(139, 92, 246, 0.6)",
    },
  },
};
