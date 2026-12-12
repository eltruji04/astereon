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
    sunGlow: "rgba(255, 214, 107, 0.35)",
    // Dark side of the Moon: faintly visible, like earthshine
    moonDark: "rgba(232, 234, 242, 0.10)",
    // The real Sun and Moon are only ~0.5° wide: drawn bigger to be visible
    minDiskRadius: 9,
    label: { color: "#9aa0b8", font: `500 12px ${FONT}`, gap: 6 },
  },
  // 3D landscape (step 20): a night scene, lit softly from the northwest.
  // Colors given as [r, g, b] are mixed in src/render/landscape3d.js.
  landscape: {
    lightFromAzDeg: 300,
    land: "#0d1020", // same as the ground, so they join seamlessly
    water: "#0c1a3a",
    sand: "#34303f",
    green: "#0f1c1b",
    road: "#20243a",
    wallDark: [20, 23, 42],
    wallLit: [92, 100, 142],
    edge: "rgba(170, 180, 230, 0.35)",
    tree: [18, 38, 34],
    haze: [11, 14, 26], // far things fade toward this
    window: "rgba(255, 210, 140, 0.8)",
    // The Facultad, drawn in more detail (from photos): light concrete,
    // a ribbon of windows on each floor, and a ground floor on pilotis
    fingDark: [44, 46, 62],
    fingLit: [138, 136, 150],
    fingGlass: "rgba(14, 20, 40, 0.85)",
    fingWindow: "rgba(255, 214, 150, 0.85)",
    fingPilotis: "rgba(6, 8, 16, 0.9)",
  },
  // Names of the brightest stars, when the "names" layer is on (step 18)
  starNames: { maxMag: 1.5, color: "rgba(154, 160, 184, 0.75)" },
  // Constellation lines and names (step 24). `gap` leaves a few pixels
  // between a line and its stars; names of the less prominent
  // constellations only appear when zoomed in (see showsName())
  constellations: {
    line: { color: "rgba(139, 92, 246, 0.42)", width: 1, gap: 4 },
    label: {
      font: `500 10.5px ${FONT}`,
      color: "rgba(167, 139, 250, 0.62)",
      uppercase: true,
      letterSpacing: "1.5px",
      minPxPerDeg: { 2: 4, 3: 7 },
    },
    // The constellation chosen in the search
    selected: {
      line: { color: "rgba(167, 139, 250, 0.95)", width: 1.8 },
      label: { color: "#e8eaf2", font: `600 11.5px ${FONT}` },
    },
  },
  // Galaxies, clusters and nebulae (step 26, style "A", made softer after
  // trying it): a thin, half-transparent light blue outline at each one's
  // real size, shaped by type (see src/render/deepsky.js)
  deepSky: {
    color: "rgba(125, 211, 252, 0.45)",
    lineWidth: 0.8,
    minRadius: 5, // smallest radius drawn, in CSS px
    tapRadius: 14, // taps count this close to the middle, even on a big object
    label: { font: `500 11px ${FONT}`, color: "rgba(125, 211, 252, 0.6)" },
  },
  // Satellites (step 27, style "B"): a silhouette of each one in mint
  // green, a color nothing else in the sky uses; dimmer and empty in the
  // Earth's shadow (see src/render/satellites.js). `cellColor`: the lines
  // between the solar panels' cells
  satellites: {
    color: "rgb(134, 239, 172)",
    shadowColor: "rgba(134, 239, 172, 0.45)",
    cellColor: "rgba(11, 14, 26, 0.85)",
    label: { font: `600 12px ${FONT}`, color: "rgba(134, 239, 172, 0.95)", gap: 4 },
  },
  // The sky's color by the Sun's altitude (step 36, style "A", realistic;
  // see src/render/skyColor.js). `keys`: [Sun's altitude, color straight
  // up, at the horizon away from the Sun, glow toward the Sun], from day to
  // night; below the last one the sky is just `background`.
  daylight: {
    keys: [
      [10, [52, 110, 190], [150, 190, 228], [235, 240, 245]],
      [2, [70, 105, 170], [175, 172, 192], [250, 182, 112]],
      [-2, [45, 65, 122], [118, 110, 152], [240, 128, 70]],
      [-6, [22, 32, 70], [55, 55, 96], [172, 82, 62]],
      [-12, [13, 18, 40], [22, 25, 50], [58, 36, 62]],
      [-18, [11, 14, 26], [11, 14, 26], [11, 14, 26]],
    ],
    horizonPower: 3, // how fast the horizon's color gives way to the zenith's
    glowSpread: 3.2, // bigger: a narrower glow around the Sun
    aureole: { spread: 120, strength: 0.6, untilSunAltDeg: -4 },
    gridPx: 8, // one computed point every 8 CSS px (see drawSkyBackground)
    // The landscape by day (mixed with the night's colors at dusk and dawn)
    landscape: {
      land: "#3b4049",
      water: "#4a76a4",
      sand: "#a99c82",
      green: "#3f5c43",
      road: "#585b62",
      wallDark: [86, 90, 106],
      wallLit: [196, 198, 206],
      edge: "rgba(40, 42, 60, 0.35)",
      tree: [44, 74, 50],
      haze: [150, 188, 226],
      window: "rgba(70, 90, 120, 0.6)",
      fingDark: [112, 112, 120],
      fingLit: [214, 212, 204],
      fingGlass: "rgba(60, 80, 110, 0.85)",
      fingWindow: "rgba(90, 112, 142, 0.8)",
      fingPilotis: "rgba(40, 40, 50, 0.9)",
    },
  },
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

/** The red chosen in step 19 ("medium"); same as --night-red in src/styles/main.css. */
export const NIGHT_RED = [255, 85, 65];

/**
 * Night mode (step 19): the same sky in reds only, on black. Red light
 * disturbs the eyes' adaptation to the dark much less than white or blue
 * light, which is why observers use red flashlights.
 *
 * Every color is a shade of one red, given as [r, g, b]; `alpha` sets how
 * strong each element is. Stars all get the same red: their sizes still
 * show which ones are brighter.
 *
 * @param {[number, number, number]} red the brightest red used
 */
export function nightSkyStyle(red) {
  const shade = (alpha) => `rgba(${red[0]}, ${red[1]}, ${red[2]}, ${alpha})`;
  const solid = `rgb(${red[0]}, ${red[1]}, ${red[2]})`;
  return {
    background: "#000000",
    star: { ...SKY_STYLE.star, color: solid },
    horizon: {
      ground: "#0a0000",
      groundBottom: "#000000",
      line: shade(0.7),
      lineWidth: 1.5,
      glow: shade(0.1),
    },
    cardinals: { ...SKY_STYLE.cardinals, color: shade(0.85) },
    bodies: {
      ...SKY_STYLE.bodies,
      colors: Object.fromEntries(Object.keys(SKY_STYLE.bodies.colors).map((id) => [id, solid])),
      sunGlow: shade(0.3),
      moonDark: shade(0.1),
      label: { ...SKY_STYLE.bodies.label, color: shade(0.75) },
    },
    starNames: { ...SKY_STYLE.starNames, color: shade(0.6) },
    constellations: {
      line: { ...SKY_STYLE.constellations.line, color: shade(0.32) },
      label: { ...SKY_STYLE.constellations.label, color: shade(0.55) },
      selected: {
        line: { ...SKY_STYLE.constellations.selected.line, color: shade(0.85) },
        label: { ...SKY_STYLE.constellations.selected.label, color: solid },
      },
    },
    deepSky: {
      ...SKY_STYLE.deepSky,
      color: shade(0.4),
      label: { ...SKY_STYLE.deepSky.label, color: shade(0.5) },
    },
    satellites: {
      color: solid,
      shadowColor: shade(0.45),
      cellColor: "rgba(0, 0, 0, 0.85)",
      label: { ...SKY_STYLE.satellites.label, color: shade(0.95) },
    },
    landscape: {
      ...SKY_STYLE.landscape,
      land: "#0a0000",
      water: "#080000",
      sand: "#1c0503",
      green: "#0c0201",
      road: "#1a0402",
      wallDark: [26, 0, 0],
      wallLit: [Math.round(red[0] * 0.43), Math.round(red[1] * 0.26), Math.round(red[2] * 0.23)],
      edge: shade(0.35),
      tree: [40, 6, 4],
      haze: [0, 0, 0],
      window: shade(0.55),
      fingDark: [40, 4, 2],
      fingLit: [Math.round(red[0] * 0.55), Math.round(red[1] * 0.33), Math.round(red[2] * 0.3)],
      fingGlass: "rgba(8, 0, 0, 0.85)",
      fingWindow: shade(0.6),
      fingPilotis: "rgba(4, 0, 0, 0.9)",
    },
    selection: {
      ...SKY_STYLE.selection,
      ring: solid,
      outerRing: shade(0.35),
      label: { ...SKY_STYLE.selection.label, color: solid, background: "rgba(30, 0, 0, 0.92)", border: shade(0.6) },
    },
  };
}

/** The sky style for night mode. */
export const NIGHT_SKY_STYLE = nightSkyStyle(NIGHT_RED);
