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
  /** Clock time in 24 h format, like "01:49", in the given time zone. */
  formatTime: (date, timeZone) =>
    date.toLocaleTimeString(LOCALE, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),

  selection: {
    /** Label for a star without a proper name, e.g. "Estrella · 4,2 mag". */
    unnamedStar: (mag) => `Estrella · ${mag} mag`,
  },
  // Compass directions every 45°, starting at north and going east
  directions: ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"],

  // Object card (step 16)
  card: {
    label: "Ficha del objeto",
    close: "Cerrar",
    unnamedStar: "Estrella sin nombre",
    /** Subtitles; constellation names are in Latin for now (Spanish in step 17). */
    starSubtitle: (constellation) => `Estrella · constelación de ${constellation}`,
    bodySubtitle: (type, constellation) => `${type} · en ${constellation}`,
    bodyTypes: {
      Sun: "Estrella",
      Moon: "Satélite natural",
      Mercury: "Planeta",
      Venus: "Planeta",
      Mars: "Planeta",
      Jupiter: "Planeta",
      Saturn: "Planeta",
    },
    facts: {
      brightness: "Brillo",
      lit: "Iluminada",
      altitudeNow: "Altura ahora",
      sets: "Se pone",
      rises: "Sale",
      visible: "Visible",
      highest: "Punto más alto",
      distance: "Distancia",
    },
    allNight: "toda la noche",
    notTonight: "no esta noche",
    magnitude: (mag) => `${mag} mag`,
    degrees: (deg) => `${deg}°`,
    percent: (value) => `${value} %`,
    au: (value) => `${value} UA`,
    km: (value) => `${value} km`,
    /** "51° · sureste" */
    altitudeDirection: (deg, direction) => `${deg}° · ${direction}`,
    /** "01:49 · 72°" */
    timeAltitude: (time, deg) => `${time} · ${deg}°`,
    howToTitle: "Cómo observarlo",
    howToUp: (direction, deg) => `Ahora está al ${direction}, a ${deg}° sobre el horizonte.`,
    howToDown: "Ahora está debajo del horizonte.",
    highestPast: (time) => `Estuvo en su punto más alto a las ${time}.`,
    highestNext: (time) => `Va a estar en su punto más alto a las ${time}.`,
    sunWarning: "Nunca mires el Sol directamente, ni con binoculares ni con telescopio: daña la vista.",
  },
};
