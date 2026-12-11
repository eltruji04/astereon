// User-facing texts in Spanish. Code never contains these strings directly:
// it reads them from here, so an English file can be added later.
//
// To add English (step 21 left everything ready): copy this file to en.js,
// translate it with lang "en", and have main.js import the right one. The
// data files already keep their texts by language, like
// { "es": "Sirio", "en": "Sirius" }: pick() chooses this file's language.

import constellations from "./constellations.es.js";

const LOCALE = "es-UY";

const LANG = "es";

export default {
  /** Language code, for <html lang> and for the texts inside data files. */
  lang: LANG,
  locale: LOCALE,
  /**
   * The text for this language from a data field like { es: "Sirio", en: "Sirius" }.
   * @returns {string | null} null when the field is missing
   */
  pick: (field) => field?.[LANG] ?? null,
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

  /** Short date, like "jue 10 dic", in the given time zone. */
  formatDay: (date, timeZone) =>
    date
      .toLocaleDateString(LOCALE, { timeZone, weekday: "short", day: "numeric", month: "short" })
      .replace(/[.,]/g, ""),

  // Time control (step 23)
  time: {
    panel: "Control del tiempo",
    now: "Ahora",
    nowLabel: "Volver a la hora actual",
    live: "ahora",
    simulated: "hora simulada",
    previousDay: "Día anterior",
    nextDay: "Día siguiente",
    slider: "Hora del cielo: arrastrá para adelantarla o atrasarla",
    sunset: "puesta",
    dark: "oscuro",
    sunrise: "salida",
    /** Read by screen readers on the slider, e.g. "22:30, noche cerrada". */
    sliderValue: (time, dark) => (dark ? `${time}, noche cerrada` : time),
  },

  selection: {
    /** Label for a star without a proper name, e.g. "Estrella · 4,2 mag". */
    unnamedStar: (mag) => `Estrella · ${mag} mag`,
  },
  // Constellation names by IAU abbreviation, e.g. Car -> "la Quilla"
  constellations,
  /** The name on its own, without the article, to write it on the sky or list it: Car -> "Quilla". */
  constellationName: (abbreviation) => constellations[abbreviation].replace(/^(el|la|los|las) /, ""),
  // Compass directions every 45°, starting at north and going east
  directions: ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"],

  // Layers button and panel (step 18)
  layers: {
    button: "Capas",
    title: "Capas",
    items: {
      names: { name: "Nombres", description: "Planetas y estrellas más brillantes" },
      planets: { name: "Planetas", description: "Sol, Luna y planetas" },
      stars: { name: "Estrellas", description: "Las 1.637 estrellas del catálogo" },
      constellations: { name: "Constelaciones", description: "Líneas y nombres de las 88" },
      deepsky: { name: "Cielo profundo", description: "Galaxias, cúmulos de estrellas y nebulosas" },
      landscape: {
        name: "Paisaje",
        description: "La rambla del Parque Rodó con la Facultad detrás; sin él se ve lo que está bajo el horizonte",
      },
    },
    // Credit required by OpenStreetMap's license for the landscape silhouette
    landscapeCredit: "Paisaje calculado con datos de © colaboradores de OpenStreetMap",
    landscapeCreditUrl: "https://www.openstreetmap.org/copyright",
    // Every source and license (star catalog, names, fonts, photos, map data)
    allCredits: "Créditos y fuentes de todos los datos",
    allCreditsUrl: "https://github.com/eltruji04/astereon#data",
    // Red night mode (step 19), at the end of the same list
    night: { name: "Modo rojo", description: "Todo en rojo, para cuidar la vista en la oscuridad" },
  },

  // Search button and panel (step 25)
  search: {
    button: "Buscar",
    title: "Buscar en el cielo",
    placeholder: "Planeta, estrella, constelación o nebulosa",
    results: "Resultados",
    noResults: (query) =>
      `No hay nada llamado "${query}". Se buscan el Sol, la Luna, los planetas, las estrellas con nombre, las constelaciones y algunas galaxias, cúmulos y nebulosas.`,
    /** Under each star: "Estrella · en el Can Mayor" (bodies use card.bodyTypes) */
    star: "Estrella",
    starIn: (constellation) => `Estrella · en ${constellation}`,
    constellation: "Constelación",
    /** Right side of each result: where it is at the time shown */
    altitude: (deg) => `${deg}°`,
    belowHorizon: "bajo el horizonte",
  },

  // Object card (step 16)
  card: {
    label: "Ficha del objeto",
    close: "Cerrar",
    unnamedStar: "Estrella sin nombre",
    /** Subtitles, e.g. "Estrella · en la Quilla", "Planeta · en Sagitario". */
    starSubtitle: (constellation) => `Estrella · en ${constellation}`,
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
    // Deep-sky objects (step 26), by the type in deepsky.json
    deepSkyTypes: {
      galaxy: "Galaxia",
      globular: "Cúmulo globular",
      open: "Cúmulo abierto",
      nebula: "Nebulosa",
    },
    facts: {
      brightness: "Brillo",
      lit: "Iluminada",
      altitudeNow: "Altura ahora",
      altitudeAt: (time) => `Altura a las ${time}`,
      sets: "Se pone",
      rises: "Sale",
      visible: "Visible",
      highest: "Punto más alto",
      distance: "Distancia",
      size: "Tamaño",
    },
    allNight: "toda la noche",
    notTonight: "no esta noche",
    magnitude: (mag) => `${mag} mag`,
    degrees: (deg) => `${deg}°`,
    percent: (value) => `${value} %`,
    au: (value) => `${value} UA`,
    km: (value) => `${value} km`,
    /** Apparent sizes: "2,5°", "10,8° × 9,2°", "32′", "45′ × 30′" */
    sizeDegrees: (value) => `${value}°`,
    sizeDegrees2: (long, short) => `${long}° × ${short}°`,
    sizeArcmin: (value) => `${value}′`,
    sizeArcmin2: (long, short) => `${long}′ × ${short}′`,
    /** "51° · sureste" */
    altitudeDirection: (deg, direction) => `${deg}° · ${direction}`,
    /** "01:49 · 72°" */
    timeAltitude: (time, deg) => `${time} · ${deg}°`,
    howToTitle: "Cómo observarlo",
    /** "Ahora", or "A las 03:00" when another time was picked with the time control. */
    when: (time) => (time ? `A las ${time}` : "Ahora"),
    howToUp: (when, direction, deg) => `${when} está al ${direction}, a ${deg}° sobre el horizonte.`,
    howToDown: (when) => `${when} está debajo del horizonte.`,
    highestPast: (time) => `Estuvo en su punto más alto a las ${time}.`,
    highestNext: (time) => `Va a estar en su punto más alto a las ${time}.`,
    sunWarning: "Nunca mires el Sol directamente, ni con binoculares ni con telescopio: daña la vista.",
    /** Under the photo: "Foto: NASA · Dominio público" */
    photoCredit: (credit, license) => `Foto: ${credit} · ${license}`,
    // License codes in cards.json that need a translation; the rest (like
    // "CC BY 4.0") are shown as they are
    licenses: { "public-domain": "Dominio público", CC0: "CC0 (dominio público)" },
    learnMore: "Aprender más",
    newTab: "(se abre en otra pestaña)",
  },
};
