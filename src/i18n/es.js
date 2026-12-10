// User-facing texts in Spanish. Code never contains these strings directly:
// it reads them from here, so an English file can be added later.

const LOCALE = "es-UY";

export default {
  locale: LOCALE,
  /** Number with a decimal comma, like "4,2". */
  formatNumber: (value, digits) =>
    value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits }),

  sky: {
    label: "Cielo de esta noche visto desde Montevideo",
  },
  // Cardinal points every 45°, starting at north and going east.
  cardinals: ["N", "NE", "E", "SE", "S", "SO", "O", "NO"],
  // Solar System bodies, by Astronomy Engine id
  bodies: {
    Sun: "Sol",
    Moon: "Luna",
    Mercury: "Mercurio",
    Venus: "Venus",
    Mars: "Marte",
    Jupiter: "Júpiter",
    Saturn: "Saturno",
  },
  selection: {
    /** Label for a star without a proper name, e.g. "Estrella · 4,2 mag". */
    unnamedStar: (mag) => `Estrella · ${mag} mag`,
  },
};
