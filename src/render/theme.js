/**
 * Visual style of the sky: soft real star colors with a glow on the
 * brightest ones, and the app's violet accent on the horizon and the
 * cardinal points. NIGHT_SKY_STYLE, below, is the same in red for the
 * night mode.
 *
 * Background and violet match the CSS variables in src/styles/main.css.
 */

// Same font as the rest of the interface (see --font-sans in src/styles/main.css)
export const FONT = "'Inter Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

// Dark edge around the names on the sky (src/render/labelHalo.js): black, so
// it also fits the night mode, and half transparent, so it stays soft
const LABEL_HALO = "rgba(0, 0, 0, 0.6)";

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
      Uranus: "#c4ecee",
      Neptune: "#8fb2ee",
    },
    // Jupiter's four big moons, next to its disk (src/render/jupiterMoons.js)
    moons: {
      radius: 2.5,
      color: "rgb(240, 234, 220)",
      edge: "rgba(40, 30, 20, 0.7)", // ring around a moon crossing in front of Jupiter
      shadow: "rgba(240, 234, 220, 0.45)", // a moon in Jupiter's shadow: only its outline
      label: { font: `500 11px ${FONT}`, color: "rgba(232, 234, 242, 0.75)", gap: 12, halo: LABEL_HALO },
    },
    // Far away, planets are dots like the stars, with these tints
    dots: {
      Mercury: "rgb(232, 226, 214)",
      Venus: "rgb(255, 248, 228)",
      Mars: "rgb(255, 190, 150)",
      Jupiter: "rgb(250, 236, 214)",
      Saturn: "rgb(246, 228, 180)",
      Uranus: "rgb(200, 238, 240)",
      Neptune: "rgb(165, 195, 245)",
    },
    // Up close, discs with soft shading: see src/render/planetDisks.js
    disk: {
      Sun: {
        // Lighter in the center, orange at the edge (limb darkening)
        disk: [
          [0, "#fffbec"],
          [0.55, "#fff0c2"],
          [0.85, "#ffd77e"],
          [1, "#ffb84d"],
        ],
        glow: ["rgba(255, 214, 107, 0.22)", "rgba(255, 236, 180, 0.55)", "rgba(255, 236, 180, 0)"],
      },
      Moon: {
        base: "#e4e2da",
        sea: "rgba(150, 149, 144, 0.75)",
        seaHalo: "rgba(158, 157, 152, 0.4)",
        crater: "#f7f6f1",
        craterHalo: "rgba(247, 246, 241, 0.4)",
      },
      Mercury: { base: "#bdb4a8" },
      // The blue-green of methane (Uranus) and a deeper blue (Neptune)
      Uranus: { base: "#bfe6e8" },
      Neptune: { base: "#6f97dd" },
      Venus: { base: "#f6ecd2" },
      Mars: {
        base: "#d9804f",
        dark: "rgba(148, 82, 58, 0.7)",
        darkHalo: "rgba(148, 82, 58, 0.35)",
        bright: "#eba57a",
        brightHalo: "rgba(235, 165, 122, 0.4)",
        cap: "#f6f2ea",
        capHalo: "rgba(246, 242, 234, 0.45)",
      },
      Jupiter: {
        zone: "#efe3cb",
        belt: "#c39a73",
        beltDark: "#b0845d",
        pole: "#b8aa98",
        spot: "#cf7550",
        spotHalo: "rgba(207, 117, 80, 0.45)",
      },
      Saturn: {
        zone: "#f1e1b2",
        belt: "#d8bf86",
        pole: "#c3bfa5",
        ringA: "#d7c79c",
        ringB: "#efe2bd",
        ringC: "rgba(215, 199, 156, 0.35)",
        ringEdge: "rgba(11, 14, 26, 0.18)",
      },
    },
    // The real Sun and Moon are only ~0.5° wide: drawn bigger to be visible
    minDiskRadius: 9,
    label: { color: "#9aa0b8", font: `500 12px ${FONT}`, gap: 6, halo: LABEL_HALO },
  },
  // 3D landscape: a night scene, lit softly from the northwest.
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
    // Seen from the Mirador: far ground fades toward a gray a little lighter
    // than the night sky (so the hills' outline still reads), and the city's lights
    farHaze: [26, 29, 46],
    cityLight: "rgba(255, 200, 130, 0.85)",
    streetLight: "rgba(255, 165, 85, 0.8)",
    // The Facultad, drawn in more detail (from photos): light concrete,
    // a ribbon of windows on each floor, and a ground floor on pilotis
    fingDark: [44, 46, 62],
    fingLit: [138, 136, 150],
    fingGlass: "rgba(14, 20, 40, 0.85)",
    fingWindow: "rgba(255, 214, 150, 0.85)",
    fingPilotis: "rgba(6, 8, 16, 0.9)",
  },
  // Names of the brightest stars, when the "names" layer is on
  starNames: { maxMag: 1.5, color: "rgba(154, 160, 184, 0.75)" },
  // Constellation lines and names. `gap` leaves a few pixels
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
      halo: LABEL_HALO,
    },
    // The constellation chosen in the search
    selected: {
      line: { color: "rgba(167, 139, 250, 0.95)", width: 1.8 },
      label: { color: "#e8eaf2", font: `600 11.5px ${FONT}` },
    },
  },
  // Galaxies, clusters and nebulae: a thin, half-transparent light blue outline at each one's
  // real size, shaped by type (see src/render/deepsky.js)
  deepSky: {
    color: "rgba(125, 211, 252, 0.45)",
    lineWidth: 0.8,
    minRadius: 5, // smallest radius drawn, in CSS px
    tapRadius: 14, // taps count this close to the middle, even on a big object
    label: { font: `500 11px ${FONT}`, color: "rgba(125, 211, 252, 0.6)", halo: LABEL_HALO },
  },
  // The Milky Way as a glow with star dust (see src/render/milkyWay.js):
  // a bluish white glow, its strength `glowAlpha` · (value / 5)^`glowExponent`
  // on a grid of one point every `gridPx`, and tiny points in three
  // brightnesses (`dust`: their opacity and their size in CSS px)
  milkyWay: {
    color: [214, 218, 245],
    glowAlpha: 0.2,
    glowExponent: 0.85,
    gridPx: 4,
    dust: [
      { alpha: 0.18, size: 0.9 },
      { alpha: 0.3, size: 0.9 },
      { alpha: 0.45, size: 1.2 },
    ],
  },
  // The city's haze (see src/render/cityGlow.js): a
  // gray, a little warm, from `zenithAlpha` straight up to `horizonAlpha`
  // at the horizon (times how bright the place's sky is), rising like
  // (1 − sin altitude)^`power`; on a grid of one point every `gridPx`
  cityGlow: { color: [150, 140, 150], zenithAlpha: 0.06, horizonAlpha: 0.3, power: 3, gridPx: 8 },
  // Satellites: a silhouette of each one in mint
  // green, a color nothing else in the sky uses; dimmer and empty in the
  // Earth's shadow (see src/render/satellites.js). `cellColor`: the lines
  // between the solar panels' cells
  satellites: {
    color: "rgb(134, 239, 172)",
    shadowColor: "rgba(134, 239, 172, 0.45)",
    cellColor: "rgba(11, 14, 26, 0.85)",
    label: { font: `600 12px ${FONT}`, color: "rgba(134, 239, 172, 0.95)", gap: 4, halo: LABEL_HALO },
  },
  // The sky's color by the Sun's altitude, realistic (see
  // src/render/skyColor.js). `keys`: [Sun's altitude, color straight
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
      farHaze: [150, 188, 226],
      // By day the far city (drawn as lights at night) shows as specks of roofs, lighter than the land
      cityLight: "rgba(140, 144, 156, 0.9)",
      streetLight: "rgba(255, 165, 85, 0)",
      fingDark: [112, 112, 120],
      fingLit: [214, 212, 204],
      fingGlass: "rgba(60, 80, 110, 0.85)",
      fingWindow: "rgba(90, 112, 142, 0.8)",
      fingPilotis: "rgba(40, 40, 50, 0.9)",
    },
  },
  // The lines that teach, each with its own color:
  // the ecliptic golden like the Sun, the equator light blue, the meridian
  // pink and the grid a faint gray (see src/render/referenceLines.js)
  referenceLines: {
    equator: { color: "rgba(96, 165, 250, 0.6)", label: "rgba(96, 165, 250, 0.9)", width: 1.2 },
    ecliptic: { color: "rgba(251, 191, 36, 0.6)", label: "rgba(251, 191, 36, 0.9)", width: 1.2 },
    meridian: { color: "rgba(244, 114, 182, 0.5)", label: "rgba(244, 114, 182, 0.9)", width: 1.2 },
    grid: { color: "rgba(200, 210, 235, 0.16)", label: "rgba(200, 210, 235, 0.55)", width: 0.8 },
    font: `600 10px ${FONT}`,
    letterSpacing: "1.2px",
    gridFont: `500 10px ${FONT}`,
    markFont: `600 11px ${FONT}`,
    monthDotRadius: 2.6,
  },
  // An object's path during the night (src/render/skyPath.js)
  path: {
    line: "rgba(167, 139, 250, 0.7)",
    pastLine: "rgba(167, 139, 250, 0.3)",
    width: 2,
    dot: "#a78bfa",
    dotRadius: 2.5,
    label: { font: `600 11px ${FONT}`, color: "#ddd6fe" },
    pastLabel: "rgba(221, 214, 254, 0.45)",
  },
  // ...and the star trails while the night plays (src/render/trails.js)
  trails: {
    alpha: 0.55,
    maxMag: 3.5, // only the bright stars: with all of them the sky turns into a gray blur
    minWidth: 0.8,
    maxWidth: 3,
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

/** The night mode's red, a medium one; same as --night-red in src/styles/main.css. */
export const NIGHT_RED = [255, 85, 65];

/**
 * Night mode: the same sky in reds only, on black. Red light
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
      // Planets far away: the same red as the stars
      dots: Object.fromEntries(Object.keys(SKY_STYLE.bodies.dots).map((id) => [id, solid])),
      moons: {
        ...SKY_STYLE.bodies.moons,
        color: solid,
        edge: "rgba(0, 0, 0, 0.8)",
        shadow: shade(0.45),
        label: { ...SKY_STYLE.bodies.moons.label, color: shade(0.75) },
      },
      // Up close: every color turned into the red of the same brightness
      disk: toRed(SKY_STYLE.bodies.disk, red),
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
    // The same red as the stars; a little stronger, since red looks darker
    milkyWay: {
      ...SKY_STYLE.milkyWay,
      color: [...red],
      glowAlpha: 0.24,
      dust: SKY_STYLE.milkyWay.dust.map((dot) => ({ ...dot, alpha: Math.min(1, dot.alpha * 1.3) })),
    },
    // A dark red haze: the sky stays black, the horizon only a little lighter
    cityGlow: { ...SKY_STYLE.cityGlow, color: [...red], zenithAlpha: 0.04, horizonAlpha: 0.18 },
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
      farHaze: [16, 2, 1],
      cityLight: shade(0.6),
      streetLight: shade(0.45),
      fingDark: [40, 4, 2],
      fingLit: [Math.round(red[0] * 0.55), Math.round(red[1] * 0.33), Math.round(red[2] * 0.3)],
      fingGlass: "rgba(8, 0, 0, 0.85)",
      fingWindow: shade(0.6),
      fingPilotis: "rgba(4, 0, 0, 0.9)",
    },
    path: {
      ...SKY_STYLE.path,
      line: shade(0.7),
      pastLine: shade(0.3),
      dot: solid,
      label: { ...SKY_STYLE.path.label, color: shade(0.9) },
      pastLabel: shade(0.45),
    },
    trails: SKY_STYLE.trails,
    // Without colors, the teaching lines are told apart by their dashes
    referenceLines: {
      ...SKY_STYLE.referenceLines,
      equator: { color: shade(0.5), label: shade(0.8), width: 1.2, dash: [8, 6] },
      ecliptic: { color: shade(0.55), label: shade(0.85), width: 2, dash: [1.5, 5] },
      meridian: { color: shade(0.45), label: shade(0.8), width: 1.2, dash: [14, 6] },
      grid: { color: shade(0.14), label: shade(0.5), width: 0.8 },
    },
    selection: {
      ...SKY_STYLE.selection,
      ring: solid,
      outerRing: shade(0.35),
      label: { ...SKY_STYLE.selection.label, color: solid, background: "rgba(30, 0, 0, 0.92)", border: shade(0.6) },
    },
  };
}

/**
 * A color, or every color in an object or array, turned into `red` with the
 * same brightness (luminance): the planets keep their bands and seas in reds.
 *
 * @param {any} value "#rrggbb", "rgb(…)", "rgba(…)", or an object/array of them
 * @param {[number, number, number]} red
 */
export function toRed(value, red) {
  if (Array.isArray(value)) return value.map((item) => toRed(item, red));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, toRed(item, red)]));
  }
  if (typeof value !== "string") return value;
  let rgba = null;
  const hex = value.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (hex) rgba = [...hex.slice(1).map((h) => parseInt(h, 16)), 1];
  const fn = value.match(/^rgba?\(([^)]+)\)$/);
  if (fn) {
    const parts = fn[1].split(",").map(Number);
    rgba = [parts[0], parts[1], parts[2], parts[3] ?? 1];
  }
  if (!rgba) return value;
  const luminance = (0.2126 * rgba[0] + 0.7152 * rgba[1] + 0.0722 * rgba[2]) / 255;
  // Green and blue rounded down, so they never pass the red's own share of them
  const [r, g, b] = red.map((channel, i) => (i === 0 ? Math.round : Math.floor)(channel * luminance));
  return `rgba(${r}, ${g}, ${b}, ${rgba[3]})`;
}

/** The sky style for night mode. */
export const NIGHT_SKY_STYLE = nightSkyStyle(NIGHT_RED);
