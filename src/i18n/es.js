// User-facing texts in Spanish, with the same keys as en.js (a test checks
// that both files have the same shape). Code never contains these strings
// directly: src/i18n/index.js gives it one of the two files. The data files
// keep their texts by language, like { "es": "Sirio", "en": "Sirius" }:
// pick() chooses this file's language.

import constellations from "./constellations.es.js";
import constellationGenitives from "./constellationGenitives.js";

const LOCALE = "es-UY";

const LANG = "es";

/** Number with a decimal comma, like "4,2". */
const formatNumber = (value, digits) =>
  value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });

// The Bortle classes as "cielo …" (titles of the table in
// Wikipedia's "Bortle scale", oldid 1391377361; class 4.5 counts as 4)
const BORTLE_NAMES = {
  1: "excelente, muy oscuro",
  2: "oscuro de verdad",
  3: "de campo",
  4: "de campo con más luz",
  5: "de suburbio",
  6: "de suburbio luminoso",
  7: "entre suburbio y ciudad",
  8: "de ciudad",
};

export default {
  /** Language code, for <html lang> and for the texts inside data files. */
  lang: LANG,
  locale: LOCALE,
  /**
   * The text for this language from a data field like { es: "Sirio", en: "Sirius" }.
   * @returns {string | null} null when the field is missing
   */
  pick: (field) => field?.[LANG] ?? null,
  /** A data text that is the same in every language (a string, like "NASA") or kept by language ({es, en}). */
  textOf: (value) => (typeof value === "string" ? value : (value?.[LANG] ?? null)),
  formatNumber,

  sky: {
    /** "Cielo de esta noche visto desde Montevideo" (place from place.names) */
    label: (place) => `Cielo de esta noche visto desde ${place}`,
    /** The arrows at the edge, for screen readers: "Saturno, fuera de la pantalla: ir hasta ahí" */
    arrowLabel: (name) => `${name}, fuera de la pantalla: ir hasta ahí`,
  },

  // Where the sky is computed from: Montevideo or the phone's GPS
  place: {
    /** By location id (src/ui/placeChoice.js) */
    names: { montevideo: "Montevideo", gps: "tu ubicación" },
    /** The weather panel says where its forecast is for */
    forecastFor: { montevideo: "la FING", gps: "tu ubicación" },
    /** Coordinates with 2 decimals, like "34,92° S · 56,17° O" */
    coords: (latDeg, lonDeg) =>
      `${Math.abs(latDeg).toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}° ${latDeg < 0 ? "S" : "N"} · ` +
      `${Math.abs(lonDeg).toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}° ${lonDeg < 0 ? "O" : "E"}`,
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
    Uranus: "Urano",
    Neptune: "Neptuno",
  },
  // Jupiter's four big moons (the Galilean moons), by Astronomy Engine key
  jupiterMoons: { io: "Ío", europa: "Europa", ganymede: "Ganimedes", callisto: "Calisto" },
  /** Clock time in 24 h format, like "01:49", in the given time zone. */
  formatTime: (date, timeZone) =>
    date.toLocaleTimeString(LOCALE, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),

  /** Short date, like "jue 10 dic", in the given time zone. */
  formatDay: (date, timeZone) =>
    date
      .toLocaleDateString(LOCALE, { timeZone, weekday: "short", day: "numeric", month: "short" })
      .replace(/[.,]/g, ""),

  /** Date without weekday, like "10 dic", or "10 dic 2025" with the year. */
  formatDate: (date, timeZone, withYear = false) =>
    date
      .toLocaleDateString(LOCALE, {
        timeZone,
        day: "numeric",
        month: "short",
        ...(withYear ? { year: "numeric" } : {}),
      })
      .replace(/[.,]/g, "")
      .replace(/ de /g, " "),

  // How to move around the sky, the first time (src/ui/sky/gestureCoach.js)
  coach: {
    steps: {
      drag: {
        touch: {
          title: "Mirá alrededor",
          text: "Arrastrá con un dedo para girar el cielo, como si movieras la cabeza.",
        },
        mouse: {
          title: "Mirá alrededor",
          text: "Arrastrá con el mouse para girar el cielo, como si movieras la cabeza.",
        },
      },
      pinch: {
        touch: { title: "Acercá y alejá", text: "Pellizcá con dos dedos para acercarte a una parte del cielo." },
        mouse: {
          title: "Acercá y alejá",
          text: "Usá la rueda del mouse (o dos dedos en el trackpad) para acercarte a una parte del cielo.",
        },
      },
      tap: {
        touch: {
          title: "Tocá lo que veas",
          text: "Tocá una estrella, un planeta o la Luna para ver su ficha: qué es, cuándo sale y cómo encontrarlo.",
        },
        mouse: {
          title: "Hacé clic en lo que veas",
          text: "Hacé clic en una estrella, un planeta o la Luna para ver su ficha: qué es, cuándo sale y cómo encontrarlo.",
        },
      },
    },
    /** For screen readers, on the dots: "Paso 1 de 3" */
    stepOf: (step, total) => `Paso ${step} de ${total}`,
    skip: "Saltar",
    next: "Siguiente",
    start: "Empezar",
  },

  // Time control
  time: {
    panel: "Control del tiempo",
    now: "Ahora",
    nowLabel: "Volver a la hora actual",
    // The night in 20 seconds
    play: "Reproducir la noche",
    pause: "Pausar",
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
    // The row under the bar: what happens during the night (src/ui/time/barMarks.js).
    // A planet's mark is when it gets 10° high (or goes below that) in a dark sky.
    marks: {
      moonShort: (rise) => `Luna ${rise ? "↑" : "↓"}`,
      moonRise: (clock) => `${clock} · Sale la Luna`,
      moonSet: (clock) => `${clock} · Se pone la Luna`,
      planetShort: (name, rise) => `${name} ${rise ? "↑" : "↓"}`,
      planetRise: (name, clock) => `${clock} · ${name} ya se ve (pasa los 10° de altura)`,
      planetSet: (name, clock) => `${clock} · ${name} baja de los 10° de altura`,
      // Short names under the bar; the others use the event's title ("Luna llena")
      eventShort: {
        issPass: "ISS",
        meteors: "Meteoros",
        solarEclipse: "Eclipse",
        lunarEclipse: "Eclipse",
        conjunction: "Juntos",
      },
    },
  },

  selection: {
    /** Label for a star without a proper name, e.g. "Estrella · 4,2 mag". */
    unnamedStar: (mag) => `Estrella · ${mag} mag`,
  },
  // Satellites, by the ids in satellites.json
  satellites: {
    /** Written next to each one on the sky */
    short: { iss: "ISS", tiangong: "Tiangong", hubble: "Hubble" },
    /** Card title and search result */
    names: {
      iss: "Estación Espacial Internacional",
      tiangong: "Estación espacial Tiangong",
      hubble: "Telescopio espacial Hubble",
    },
    /** Other names the search also finds (in Spanish and English) */
    aliases: {
      iss: ["ISS", "EEI", "International Space Station"],
      tiangong: ["Tiangong", "CSS", "Tianhe", "estación china", "estación espacial china", "Chinese Space Station"],
      hubble: ["Hubble", "HST", "Hubble Space Telescope"],
    },
  },
  // Constellation names by IAU abbreviation, e.g. Car -> "la Quilla"
  constellations,
  /** Other names the search also finds (en.js has "Southern Cross"...; in Spanish the names above are the usual ones) */
  constellationAliases: {},
  /** The name on its own, without the article, to write it on the sky or list it: Car -> "Quilla". */
  constellationName: (abbreviation) => constellations[abbreviation].replace(/^(el|la|los|las) /, ""),
  // Latin genitives, for catalog names like "Beta Hydri"
  constellationGenitives,
  // Compass directions every 45°, starting at north and going east
  directions: ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"],

  // Layers button and panel: buttons in a grid, in groups
  layers: {
    button: "Capas",
    title: "Capas",
    // The groups of the panel ("Para aprender" has the lines that teach)
    groups: {
      mode: "Modo",
      sky: "En el cielo",
      learn: "Para aprender",
      view: "Vista",
      where: "Desde dónde mirás",
      language: "Idioma",
    },
    // Modes: one tap shows a set of layers (src/ui/layers/layers.js)
    modes: {
      simple: {
        name: "Simple",
        description: "lo justo para empezar: estrellas, planetas, constelaciones y sus nombres.",
      },
      observe: {
        name: "Observar",
        description: "todo lo que hay en el cielo, también la Vía Láctea, el cielo profundo y los satélites.",
      },
      learn: {
        name: "Aprender",
        description:
          "Observar más el ecuador, la eclíptica y el meridiano, las líneas que enseñan cómo se mueve el cielo.",
      },
    },
    // Under the buttons: what the last one tapped shows (its description), or how they work
    tipHint: "Tocá un modo, o un botón para prenderlo o apagarlo.",
    tipName: (name, on) => `${name}${on ? "" : " (apagado)"}:`,
    items: {
      names: { name: "Nombres", description: "los planetas y las estrellas más brillantes" },
      planets: { name: "Planetas", description: "el Sol, la Luna y los planetas" },
      stars: { name: "Estrellas", description: "las 1.637 estrellas del catálogo" },
      milkyWay: {
        name: "Vía Láctea",
        description:
          "nuestra galaxia vista desde adentro: la luz de miles de millones de estrellas demasiado débiles para verlas una por una. Solo se ve con el cielo bien oscuro, lejos de las luces y sin Luna",
      },
      constellations: { name: "Constelaciones", description: "líneas y nombres de las 88" },
      deepsky: { name: "Cielo profundo", description: "galaxias, cúmulos de estrellas y nebulosas" },
      satellites: { name: "Satélites", description: "la ISS, la estación china Tiangong y el telescopio Hubble" },
      // The lines that teach
      equator: {
        name: "Ecuador",
        description:
          "el ecuador de la Tierra proyectado en el cielo; corta el horizonte justo en el este y en el oeste. La cruz es el polo, el punto alrededor del cual gira todo el cielo",
      },
      ecliptic: {
        name: "Eclíptica",
        description:
          "el camino del Sol entre las estrellas durante el año, con dónde está el primer día de cada mes; la Luna y los planetas andan siempre cerca de ella",
      },
      meridian: {
        name: "Meridiano",
        description:
          "la línea de norte a sur que pasa justo por arriba de tu cabeza (el cenit); cada astro llega a lo más alto cuando la cruza",
      },
      altAzGrid: {
        name: "Cuadrícula",
        description:
          "la altura sobre el horizonte (círculos) y el acimut, la dirección contada desde el norte hacia el este (líneas), en grados",
      },
      landscape: {
        name: "Paisaje",
        description: "la rambla o la ciudad en 3D, con sus edificios; sin él se ve lo que está bajo el horizonte",
      },
      // Not objects, the sky's color by the Sun's altitude
      skyColor: {
        name: "Color del cielo",
        description: "celeste de día y naranja al atardecer; apagado, el cielo queda siempre de noche",
      },
      // The sky as the city's lights leave it
      city: {
        name: "Cielo de ciudad",
        description:
          "lo que dejan ver las luces, según el atlas mundial de contaminación lumínica; apagado, un cielo bien oscuro.",
      },
    },
    /** After the city's sky description: "Acá: estrellas hasta magnitud 5,1, cielo de suburbio luminoso (Bortle 6)." */
    cityHere: ({ limitMag, bortle }) =>
      `Acá: estrellas hasta magnitud ${formatNumber(limitMag, 1)}, cielo ${BORTLE_NAMES[bortle]} (Bortle ${bortle}).`,
    // Red night mode, with the view buttons
    night: { name: "Modo rojo", description: "todo en rojo, para cuidar la vista en la oscuridad" },
    /** "Paisaje" description far from Montevideo, where there is no rambla */
    flatGround: "lejos de Montevideo, un suelo liso; sin él se ve lo que está bajo el horizonte",
    // Where the sky is seen from: the two landscapes and the GPS in one choice of three buttons
    place: {
      options: { fing: "Parque Rodó", mirador: "Mirador", gps: "Mi ubicación" },
      where: {
        fing: "Rambla del Parque Rodó, frente a la Facultad",
        mirador: "Mirador de la Intendencia, piso 22, a 80 m de altura",
      },
      /** Under the buttons with "Mi ubicación": "34,92° S · 56,17° O · a 3 km de la FING" */
      here: (coords, km) =>
        `${coords} · ${km < 1 ? "a menos de 1 km" : `a ${km.toLocaleString(LOCALE)} km`} de la FING`,
      refresh: "Actualizar",
      refreshLabel: "Volver a pedir la ubicación al GPS",
      searching: "Buscando tu ubicación…",
      errors: {
        unsupported: "Este navegador no puede dar la ubicación.",
        denied: "No hay permiso para usar la ubicación. Se puede dar en los ajustes del navegador.",
        unavailable: "No se pudo saber dónde estás. Probá de nuevo, mejor al aire libre.",
        polar: "Astereon todavía no funciona tan cerca de los polos (más de 65° de latitud).",
      },
    },
    // The language of the app: each name written in its own language
    languages: { es: "Español", en: "English" },
    // Every source and license (star catalog, names, fonts, photos, map data)
    allCredits: "Créditos y fuentes",
    allCreditsUrl: "https://github.com/eltruji04/astereon#data",
    // Credit required by OpenStreetMap's license for the landscapes
    landscapeCredit: "Paisajes: © colaboradores de OpenStreetMap",
    landscapeCreditUrl: "https://www.openstreetmap.org/copyright",
    // The Mirador's terrain: the full notice its license asks for is in the README (linked)
    terrainCredit: "Relieve del mirador: Copernicus WorldDEM-30, © DLR e.V. y © Airbus (ESA y Unión Europea)",
    terrainCreditUrl: "https://github.com/eltruji04/astereon#data",
    // Installing the app: only when the browser allows it, a small button at the bottom
    install: {
      button: "Instalar app",
      label: "Instalar Astereon: se abre como una app y el cielo funciona sin internet",
    },
  },

  // Names and marks of the lines that teach, written on the sky
  referenceLines: {
    equator: "ECUADOR CELESTE",
    ecliptic: "ECLÍPTICA · camino del Sol",
    meridian: "MERIDIANO · lo más alto",
    // Shorter names, where the long ones do not fit
    short: { equator: "ECUADOR", ecliptic: "ECLÍPTICA", meridian: "MERIDIANO" },
    southPole: "Polo sur celeste",
    northPole: "Polo norte celeste",
    zenith: "Cenit",
    /** Where the Sun is on the 1st of a month (0 = January): "☉ ene" */
    month: (month) =>
      `☉ ${["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][month]}`,
    /** Grid degrees: "30°" */
    degrees: (deg) => `${deg}°`,
  },

  // Search button and panel
  search: {
    button: "Buscar",
    title: "Buscar en el cielo",
    placeholder: "Planeta, estrella, constelación, nebulosa o satélite",
    results: "Resultados",
    noResults: (query) =>
      `No hay nada llamado "${query}". Se buscan el Sol, la Luna, los planetas, las estrellas con nombre, las constelaciones, algunas galaxias, cúmulos y nebulosas, y la ISS, Tiangong y Hubble.`,
    /** Under each star: "Estrella · en el Can Mayor" (bodies use card.bodyTypes) */
    star: "Estrella",
    starIn: (constellation) => `Estrella · en ${constellation}`,
    constellation: "Constelación",
    /** Right side of each result: where it is at the time shown */
    altitude: (deg) => `${deg}°`,
    belowHorizon: "bajo el horizonte",
    /** After flying to an object the landscape hides (the dashed ring shows where it is) */
    hiddenBelow: (name) => `${name} está bajo el horizonte`,
    hiddenBehind: (name) => `${name} está detrás del paisaje`,
    openCard: "Ver ficha",
    closeMessage: "Cerrar el mensaje",
  },

  // Guided tours: the app goes from one object to the
  // next and says why each one is worth a look
  tours: {
    button: "Recorridos",
    buttonLabel: "Recorridos guiados",
    title: "Recorridos",
    intro: "La app te lleva de un astro a otro y te cuenta por qué vale la pena mirarlo.",
    seasonGroup: (place) => `Para esta época, desde ${place}`,
    themesGroup: "Por tema",
    /** Under the list's title when the tours show another time: by day, the coming night */
    moment: (time) => `Con el cielo de esta noche a las ${time}.`,
    momentOther: (day, time) => `Con el cielo del ${day} a las ${time}.`,
    names: {
      /** "El cielo de diciembre" */
      season: (month) => `El cielo de ${month}`,
      planets: "Los planetas de esta noche",
      brightest: "Las estrellas más brillantes",
      nearest: "Las estrellas más cercanas",
      deepsky: "Nebulosas, cúmulos y galaxias",
      colors: "Los colores de las estrellas",
      pole: { south: "Cómo encontrar el sur", north: "Cómo encontrar el norte" },
    },
    /** Under the pole tour's name (the others list their first stops) */
    poleDescription: { south: "Con la Cruz del Sur y los Punteros", north: "Con la Osa Mayor y la estrella Polar" },
    /** The first stops' names: "Sirio, Canopus, Rigel…" */
    examples: (names, more) => `${names.join(", ")}${more ? "…" : ""}`,
    stops: (count) => (count === 1 ? "1 parada" : `${count} paradas`),
    none: "Ahora no se ve ninguno",
    /** The card */
    count: (index, total) => `${index} / ${total}`,
    progress: (index, total) => `Parada ${index} de ${total}`,
    previous: "Anterior",
    next: "Siguiente",
    finish: "Terminar",
    openCard: "Ver ficha",
    close: "Salir del recorrido",
    /** "Estrella · hacia el este · 42° de altura" (and " · a las 22:30" when the sky shows another time) */
    where: (direction, altDeg) => `hacia el ${direction} · ${altDeg}° de altura`,
    below: "bajo el horizonte",
    atTime: (time) => `a las ${time}`,
    point: "Punto del cielo",
    /** Why now: when it is highest during the night (worded to fit any object: "las Pléyades", "la Luna") */
    culminates: (time, altDeg) =>
      `Su mejor momento esta noche: a las ${time}, cuando llega a lo más alto (${altDeg}° de altura).`,
    culminated: (time, altDeg) => `Su mejor momento fue a las ${time}, a ${altDeg}° de altura: conviene no esperar.`,
    falling: "Su mejor momento es al anochecer: conviene no esperar.",
    rising: "Su mejor momento es de madrugada: cuanto más tarde, mejor.",
    faint: "A simple vista no se ve: hacen falta binoculares.",
    /** Brightest stars: magnitude like "−1,4" */
    brightestFirst: (mag) =>
      `La más brillante de las que se ven ahora: magnitud ${mag} (cuanto más bajo el número, más brillante).`,
    brightestRank: (rank, mag) => `La ${rank}.ª más brillante de las que se ven ahora: magnitud ${mag}.`,
    /** Nearest stars: distance like "8,6" */
    nearestFirst: (lightYears) => `La más cercana de las que se ven ahora: está a ${lightYears} años luz.`,
    nearestRank: (lightYears) => `Está a ${lightYears} años luz.`,
    colorsFirst:
      "El color de una estrella dice qué tan caliente es su superficie: las azules son las más calientes y las rojas, las más frías.",
    /** Finding the south or the north: titles and texts of each step */
    pole: {
      south: {
        titles: ["La Cruz del Sur", "Los Punteros", "El polo sur celeste", "El sur"],
        texts: [
          () =>
            "Cuatro estrellas brillantes en forma de cruz: es la más chica de las 88 constelaciones. Su palo largo, de Gacrux a Acrux, apunta hacia el polo sur del cielo.",
          () =>
            "Rigil Kentaurus y Hadar, al lado de la Cruz, son los Punteros: señalan dónde está. Sirven para no confundirla con la Falsa Cruz, un grupo de estrellas parecido y más grande, sin punteros.",
          (altDeg) =>
            `Prolongá el palo largo de la Cruz unas cuatro veces y media: llegás al polo sur celeste, un lugar sin estrellas brillantes alrededor del cual gira todo el cielo. Está a ${altDeg}° de altura, lo mismo que tu latitud.`,
          () =>
            "Bajá en línea recta desde el polo hasta el horizonte: ahí está el sur. Así lo podés encontrar sin brújula.",
        ],
      },
      north: {
        titles: ["La Osa Mayor", "Los Punteros", "La estrella Polar", "El norte"],
        texts: [
          () =>
            "Siete estrellas brillantes de la Osa Mayor forman el Carro, también llamado la Cacerola. Dos de ellas sirven de guía para encontrar el norte.",
          () => "Merak y Dubhe, el borde del Carro, son los Punteros: prolongá la línea que las une unas cinco veces.",
          (altDeg) =>
            `Llegás a la estrella Polar, a menos de 1° del polo norte celeste: mientras todo el cielo gira, ella casi no se mueve. Está a ${altDeg}° de altura, lo mismo que tu latitud.`,
          () =>
            "Bajá en línea recta desde la Polar hasta el horizonte: ahí está el norte. Así lo podés encontrar sin brújula.",
        ],
      },
    },
  },

  // Pointing the phone at the sky: the sky follows the
  // phone, over the app's drawing or over the camera
  pointing: {
    /** The button: its words, and its full name for screen readers */
    buttonShort: "Apuntar",
    button: "Apuntar al cielo",
    /** The first night, an invitation over the sky (src/ui/point/pointInvite.js) */
    invite: {
      title: "¿Qué estrella es esa?",
      text: "Levantá el celular hacia el cielo y Astereon te dice el nombre de lo que estás mirando.",
      try: "Probar",
      later: "Ahora no",
      laterMessage: "Cuando quieras, tocá Apuntar",
    },
    close: "Dejar de apuntar",
    adjust: "Ajustar",
    done: "Listo",
    /** "Dibujo | Cámara": what is behind the sky */
    modesLabel: "Fondo",
    modes: { drawing: "Dibujo", camera: "Cámara" },
    /** At the top: where the phone points, "ENE 68°" and "altura 34°" */
    headingLabel: (direction, azDeg, altDeg) => `Apuntás al ${direction}, ${azDeg}°, a ${altDeg}° de altura`,
    azimuth: (direction, deg) => `${direction} ${deg}°`,
    altitude: (deg) => `altura ${deg}°`,
    directions: ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"],
    /** Under the circle in the middle: what is there */
    centerLabel: "En el centro",
    waiting: "Mové un poco el celular…",
    hint: "Mové el celular · dos dedos para acercar",
    hintCamera: "Tocá una estrella para ver su ficha",
    farAway: "Lejos de Montevideo la brújula puede errar más: tocá Ajustar",
    noNorth: "Este navegador no dice dónde está el norte: tocá Ajustar",
    /** "Ajustar": the finger drags the drawing onto the real sky */
    adjusting: "Arrastrá el dibujo hasta que la Luna o una estrella brillante quede sobre la de verdad",
    adjustingNoCamera: "Arrastrá el dibujo hasta que coincida con lo que ves alrededor del celular",
    adjusted: (deg) => (deg === 0 ? "Listo: la brújula estaba bien" : `Listo: la brújula estaba corrida ${deg}°`),
    noSensor: "Este dispositivo no tiene brújula: no se puede apuntar al cielo.",
    sensorDenied: "Sin permiso para los sensores de movimiento no se puede apuntar al cielo.",
    cameraDenied: "Sin permiso para la cámara: queda el dibujo.",
    noCamera: "No se pudo abrir la cámara: queda el dibujo.",
  },

  // Events: the next 3 months seen from the chosen place. The panel also
  // has the news, in a second tab.
  events: {
    button: "Eventos",
    /** For screen readers: the button opens both tabs */
    buttonLabel: "Eventos y novedades",
    title: "Eventos y novedades",
    tabs: { events: "Eventos", news: "Novedades" },
    subtitle: (place) => `Los próximos 3 meses, vistos desde ${place}`,
    none: "No hay eventos en los próximos 3 meses.",
    hint: "Tocá un evento para ver el cielo en ese momento.",
    sources:
      "Lluvias: calendario de la International Meteor Organization. Eclipses, fases de la Luna y conjunciones: calculados por la app y comparados con la NASA y el Observatorio Naval de EE. UU.",
    // Meteor showers
    meteors: (name) => `Lluvia de meteoros: ${name}`,
    rate: (count) => `hasta unos ${count} por hora con cielo muy oscuro (en la ciudad, muchos menos)`,
    variable: "actividad variable, difícil de prever",
    radiant: (deg) => `radiante a ${deg}°`,
    moonBright: (pct) => `Luna al ${pct} %: molesta`,
    moonDark: "sin Luna que moleste",
    // Moon phases
    fullMoon: "Luna llena",
    fullMoonDetail: "La Luna ilumina toda la noche: se ven menos estrellas",
    newMoon: "Luna nueva",
    newMoonDetail: "Noche sin Luna: la mejor para ver objetos débiles",
    // Eclipses
    solarEclipse: (kind) => `Eclipse ${kind} de Sol`,
    solarKinds: { partial: "parcial", annular: "anular", total: "total" },
    solarEclipseDetail: (begin, end, pct) =>
      `de ${begin} a ${end} · se tapa hasta el ${pct} % del Sol · nunca mirarlo sin filtro para eclipses`,
    lunarEclipse: (kind) => `Eclipse ${kind} de Luna`,
    lunarKinds: { penumbral: "penumbral", partial: "parcial", total: "total" },
    lunarEclipseDetail: (begin, end, penumbral) =>
      `de ${begin} a ${end}${penumbral ? " · la Luna apenas se oscurece" : ""}`,
    // Conjunctions
    conjunction: (a, b) => `${a} y ${b}, muy juntos`,
    conjunctionDetail: (deg, direction, alt) => `a ${deg}° uno del otro · al ${direction}, a ${alt}° de altura`,
    bodyNames: {
      Moon: "La Luna",
      Mercury: "Mercurio",
      Venus: "Venus",
      Mars: "Marte",
      Jupiter: "Júpiter",
      Saturn: "Saturno",
      Uranus: "Urano",
      Neptune: "Neptuno",
    },
    // ISS
    issPass: "Pasa la ISS",
    issPassDetail: (start, end, deg, direction) => `de ${start} a ${end} · hasta ${deg}° · por el ${direction}`,
  },

  // Add to calendar: the button at the right of each event
  calendar: {
    /** For screen readers */
    add: (title) => `Agregar al calendario: ${title}`,
    google: "Google Calendar",
    ics: "Archivo .ics",
    /** When the .ics file's alarm rings, by kind of event (no entry: no alarm) */
    alarms: {
      issPass: "15 min antes",
      solarEclipse: "1 h antes",
      lunarEclipse: "1 h antes",
      conjunction: "a la puesta del Sol",
      meteors: "a la puesta del Sol",
    },
    note: (alarm) =>
      alarm
        ? `Con el archivo .ics, el calendario te avisa ${alarm}. Google Calendar usa tu aviso de siempre.`
        : "Se agrega como evento de todo el día, sin alarma.",
    /** Inside the calendar entry */
    entryNote: (place) => `Visto desde ${place}, calculado por Astereon:`,
    issNote: "Revisá la hora en Astereon el mismo día: la órbita de la ISS puede cambiar un poco.",
  },

  // Notices while the app is open
  notices: {
    see: "Ver",
    close: "Cerrar el aviso",
    issSoon: (min) => `En ${min} min pasa la ISS`,
    issNow: "Ahora pasa la ISS",
    issDetail: (direction, deg) => `aparece por el ${direction} · hasta ${deg}°`,
    soon: (min, title) => `En ${min} min · ${title}`,
    now: (title) => `Ahora · ${title}`,
    tonight: (title) => `Esta noche · ${title}`,
    conjunctionDetail: (time, direction) => `mejor a las ${time}, hacia el ${direction}`,
    meteorsDetail: (time) => `noche del máximo · mejor hacia las ${time}`,
  },

  // News: the second tab of the events panel
  news: {
    subtitle: "Lo último de la NASA, ESO y NOIRLab, en español",
    loading: "Cargando novedades…",
    none: "No se pudieron cargar las novedades. Probá de nuevo con conexión a internet.",
    hint: "Tocá una noticia para leerla completa en su sitio.",
    sources:
      "Fuentes: NASA Ciencia (dominio público), ESO y NOIRLab (CC BY 4.0). Cada foto es la que su sitio publica con la noticia.",
  },

  // Tonight in 30 seconds: the night's note and what is worth seeing
  // The sky of a special date: the date panel and the pictures
  specialDate: {
    /** The date of the time control is a button that opens the panel */
    editDate: "Elegir una fecha",
    pickTitle: "Elegí una fecha",
    pickHint: (minYear, maxYear) => `Para adelante o para atrás, de ${minYear} a ${maxYear}`,
    day: "Día",
    month: "Mes",
    year: "Año",
    time: "Hora",
    months: [
      "enero",
      "febrero",
      "marzo",
      "abril",
      "mayo",
      "junio",
      "julio",
      "agosto",
      "septiembre",
      "octubre",
      "noviembre",
      "diciembre",
    ],
    today: "Hoy",
    hundredYears: "Hace 100 años",
    nextEclipse: "Próximo eclipse",
    noEclipse: "No hay eclipses visibles desde acá en los próximos 3 años",
    badYear: (minYear, maxYear) => `El año tiene que estar entre ${minYear} y ${maxYear}`,
    go: "Ir a esa fecha",
    close: "Cerrar",
    change: "Cambiar fecha",
    /** "Domingo 20 de julio de 1969" */
    longDate: (date, timeZone) => {
      const text = date.toLocaleDateString(LOCALE, {
        timeZone,
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      return (text.charAt(0).toUpperCase() + text.slice(1)).replace(/,/g, "");
    },
    /** "20 de julio de 1969" */
    plainDate: (date, timeZone) =>
      date.toLocaleDateString(LOCALE, { timeZone, day: "numeric", month: "long", year: "numeric" }),
    /** "20:30 · Montevideo" */
    subtitle: (time, place) => `${time} · ${place}`,
    skyTitle: "Ese día en el cielo",
    historyTitle: "Ese día en la historia",
    exact: "Ese mismo día",
    /** "Un 20 de julio" */
    sameDay: (day, month) => `Un ${day} de ${month}`,
    nearbyTitle: "Cerca de esa fecha",
    nearby: (days) =>
      Math.abs(days) === 1
        ? days > 0
          ? "1 día después"
          : "1 día antes"
        : days > 0
          ? `${days} días después`
          : `${-days} días antes`,
    noHistory: "No encontramos nada importante en la historia de la astronomía cerca de esta fecha.",
    readMore: "Leer más",
    historySource: "Fechas comprobadas con Wikidata y las fuentes enlazadas",
    makeImage: "Crear una imagen del cielo de ese día",
    makeImageHint: "Postal, carta del cielo o historia, para guardar, imprimir o compartir",
  },
  exportImage: {
    /** "El cielo del 20 de julio de 1969" */
    title: (date) => `El cielo del ${date}`,
    making: "Creando las imágenes…",
    formats: { postal: "Postal", chart: "Carta", story: "Historia" },
    formatHints: {
      postal: "4:5 · para redes",
      chart: "El cielo entero · para imprimir",
      story: "9:16 · estados e historias",
    },
    choose: "Elegí cuál querés",
    download: "Descargar",
    share: "Compartir",
    close: "Cerrar",
    placeCredit: "Nombre del lugar: © colaboradores de OpenStreetMap",
    shareText: (date, place) => `El cielo de ${place} el ${date}, con Astereon`,
    brand: "Astereon",
    /** "astereon-1969-07-20-postal.jpg" */
    fileName: (day, format) => `astereon-${day}-${format}.jpg`,
    // Inside the pictures
    skyOf: (place) => `El cielo de ${place}`,
    specialDate: "Una fecha especial",
    thatDay: (title) => `Ese día: ${title}`,
    /** "1976 · Viking 1 se posa en Marte" */
    otherYear: (year, title) => `${year} · ${title}`,
    /** What is in the middle of the picture */
    moon: (waxing, pct, direction) => `Luna ${waxing ? "creciente" : "menguante"} (${pct} %), al ${direction}`,
    body: (name, direction) => `${name}, al ${direction}`,
    near: (name, deg) => `${name} a ${deg}° de distancia`,
    eclipse: { solarEclipse: "Eclipse de Sol", lunarEclipse: "Eclipse de Luna" },
    constellation: (name) => name,
    /** The picture faces somewhere without anything special: "El cielo hacia el sur" */
    toward: (direction) => `El cielo hacia el ${direction}`,
  },
  tonight: {
    button: "Esta noche",
    /** "Esta noche · vie 11 dic" (the coming night) or "La noche del sáb 12 dic" (another one) */
    title: (day) => `Esta noche · ${day}`,
    titleOther: (day) => `La noche del ${day}`,
    levels: {
      great: "Muy buena noche",
      good: "Buena noche",
      fair: "Noche regular",
      poor: "Mala noche para mirar",
    },
    noForecast: "Sin pronóstico todavía",
    /** The note: "Cielo despejado, Luna muy fina y 6 h de oscuridad total (21:38 a 03:38)." */
    note: (sky, moon, dark) => `${sky ? `${sky}, ` : ""}${moon} y ${dark}.`,
    skies: {
      clear: "cielo despejado",
      few: "pocas nubes",
      broken: "nubes a ratos",
      overcast: "cielo cubierto",
    },
    rain: (pct) => ` (lluvia ${pct} %)`,
    moons: {
      thin: (pct) => `Luna muy fina (${pct} %)`,
      down: () => "sin Luna en las horas oscuras",
      setsEarly: (pct, time) => `la Luna (${pct} %) se pone a las ${time}`,
      risesLate: (pct, time) => `la Luna (${pct} %) sale a las ${time}`,
      bright: (pct) => `Luna brillante (${pct} %) casi toda la noche`,
      dim: (pct) => `Luna al ${pct} % buena parte de la noche`,
    },
    dark: (hours, from, to) => `${hours} h de oscuridad total (${from} a ${to})`,
    hours: (hours) => `${hours} h`,
    best: (from, to) => `Lo mejor: de ${from} a ${to}`,
    noBest: "Sin horas despejadas y oscuras",
    noBestMoon: "Despejado, pero con la Luna arriba en todas las horas oscuras",
    // Short facts
    factDark: "Oscuro",
    factMoon: "Luna",
    factClouds: "Nubes",
    cloudsTitle: "Nubes hora por hora",
    cloudsLegend: "Nubes hora por hora · resaltadas, las horas de oscuridad total",
    seeHours: "Ver la noche hora por hora",
    // What is worth seeing
    highlightsTitle: "Para ver",
    nothing: "Esta noche no se ven la Luna ni los planetas.",
    planetDetail: (from, to, direction, alt) => `de ${from} a ${to} · al ${direction}, hasta ${alt}°`,
    // Uranus and Neptune
    withBinoculars: "con binoculares",
    moonTitle: (waxing, pct) => `Luna ${waxing ? "creciente" : "menguante"} (${pct} %)`,
    moonDetail: (from, to, direction) => `de ${from} a ${to} · al ${direction}`,
    moonSets: (time, direction) => `se pone a las ${time}, al ${direction}`,
    hint: "Tocá algo para verlo en el cielo.",
    seeSky: "Ver el cielo",
  },

  // Weather: summary at the top left and the night hour by hour
  weather: {
    percent: (value) => `${value} %`,
    degrees: (value) => `${value}°`,
    /** Read by screen readers on the summary */
    chipLabel: (time, cloud, rain, temp) =>
      `Tiempo a las ${time}: nubes ${cloud}, lluvia ${rain}, ${temp}. Tocá para ver el resumen de la noche`,
    noForecast: "Sin pronóstico",
    noForecastLabel: "Sin pronóstico para esta hora. Tocá para ver el resumen de la noche",
    noForecastLong: "El pronóstico llega hasta una semana adelante: para esta noche todavía no hay.",
    /** "Tiempo la noche del vie 11 dic" */
    title: (day) => `Tiempo la noche del ${day}`,
    subtitle: (place, day, time) => `Pronóstico para ${place} · actualizado el ${day} a las ${time}`,
    columns: { hour: "Hora", cloud: "Nubes", rain: "Lluvia", temp: "Temp.", wind: "Viento km/h" },
    pickHour: (time) => `Ver el cielo a las ${time}`,
    pickHint: "Tocá una hora para ver el cielo en ese momento.",
    // Required by Open-Meteo's license (CC BY 4.0): a link next to its data
    credit: "Datos del tiempo: Open-Meteo.com",
    creditUrl: "https://open-meteo.com/",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  },

  // Object card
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
      Uranus: "Planeta",
      Neptune: "Planeta",
    },
    // Deep-sky objects, by the type in deepsky.json
    deepSkyTypes: {
      galaxy: "Galaxia",
      globular: "Cúmulo globular",
      open: "Cúmulo abierto",
      nebula: "Nebulosa",
    },
    // Satellites
    satelliteTypes: { iss: "Estación espacial", tiangong: "Estación espacial", hubble: "Telescopio espacial" },
    /** "Estación espacial · en órbita a 415 km" */
    satelliteSubtitle: (type, km) => `${type} · en órbita a ${km} km`,
    satellite: {
      sunlit: "le da el Sol",
      inShadow: "en la sombra de la Tierra",
      belowHorizon: "bajo el horizonte",
      /** Speed, e.g. "27.600 km/h" */
      speed: (value) => `${value} km/h`,
      /** When the orbit data was made, e.g. "jue 10 dic · 10:13" */
      elementsDate: (day, time) => `${day} · ${time}`,
      passesTitle: "Próximas pasadas visibles",
      /** One pass: "22:58 → 23:00 · hasta 20° · del suroeste al sureste" */
      pass: (times, deg, from, to) => `${times} · hasta ${deg}° · del ${from} al ${to}`,
      /** A short pass that stays on one side: "22:58 → 23:00 · hasta 20° · al sur" */
      passOneSide: (times, deg, direction) => `${times} · hasta ${deg}° · al ${direction}`,
      /** When it can be seen: "22:58 → 23:00", or one time if it lasts less than a minute */
      passTimes: (start, end) => (start === end ? start : `${start} → ${end}`),
      noPasses: (place) => `No pasa a la vista desde ${place} en los próximos 10 días.`,
      passesNote:
        "Una pasada visible: más de 10° sobre el horizonte, con el cielo oscuro y el satélite iluminado por el Sol. Cruza el cielo en pocos minutos, como una estrella que no titila.",
      tooOld: "Los datos de su órbita tienen más de 30 días: no se puede saber bien dónde está.",
      // How to observe it
      howToLit: (when, direction, deg) =>
        `${when} está al ${direction}, a ${deg}° sobre el horizonte, y le da el Sol: se ve como un punto que se mueve sin titilar.`,
      howToShadow: (when, direction, deg) =>
        `${when} está al ${direction}, a ${deg}° sobre el horizonte, pero en la sombra de la Tierra: no se ve.`,
      howToDown: (when) => `${when} está debajo del horizonte.`,
      whyTwilight:
        "Se ve mejor un rato después de la puesta del Sol o antes de la salida: el cielo ya está oscuro, pero allá arriba todavía le da el Sol. A medianoche suele estar en la sombra de la Tierra.",
    },
    // Jupiter's four big moons
    moon: {
      /** "Luna de Júpiter · en Cáncer" */
      subtitle: (constellation) => `Luna de Júpiter · en ${constellation}`,
      whereLabel: "Junto a Júpiter",
      sides: { east: "al este", west: "al oeste", north: "al norte", south: "al sur" },
      /** "3,2′ al este" */
      apart: (distance, side) => `${distance} ${side}`,
      arcsec: (value) => `${value}″`,
      behind: "detrás de Júpiter",
      inShadow: "en la sombra de Júpiter",
      inFront: "delante de Júpiter",
      diameter: "Diámetro",
      period: "Una vuelta a Júpiter",
      days: (value) => `${value} días`,
      howToUp: (when, direction, deg) =>
        `${when} Júpiter está al ${direction}, a ${deg}° sobre el horizonte. Con binoculares apoyados en algo firme, sus lunas se ven como puntitos en línea a su lado.`,
      /** "Esta luna no se ve: está detrás de Júpiter." */
      notSeen: (where) => `Esta luna no se ve: está ${where}.`,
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
      sunlight: "Luz del Sol",
      heightKm: "Altura sobre la Tierra",
      speed: "Velocidad",
      elements: "Datos de la órbita",
    },
    allNight: "toda la noche",
    untilDawn: "hasta el amanecer",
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
    // After "How to observe it", in the cards that have one (Jupiter's moons)
    curiousTitle: "Un dato curioso",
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
    // The object's path during the night, drawn on the sky
    path: { show: "Ver su camino esta noche", hide: "Ocultar su camino" },

    // What a star is and where its name comes from
    star: {
      /**
       * The Greek letters of HYG's catalog names ("Bet" in "Bet Hyi"), in
       * alphabet order: symbol and Spanish name, written as in the star
       * articles of Spanish Wikipedia ("Ji Carinae", "Ni Puppis", "Fi Velorum",
       * "Ípsilon Carinae", "Ómicron Velorum", "Épsilon Centauri").
       */
      greek: {
        Alp: ["α", "Alfa"],
        Bet: ["β", "Beta"],
        Gam: ["γ", "Gamma"],
        Del: ["δ", "Delta"],
        Eps: ["ε", "Épsilon"],
        Zet: ["ζ", "Zeta"],
        Eta: ["η", "Eta"],
        The: ["θ", "Theta"],
        Iot: ["ι", "Iota"],
        Kap: ["κ", "Kappa"],
        Lam: ["λ", "Lambda"],
        Mu: ["μ", "Mu"],
        Nu: ["ν", "Ni"],
        Xi: ["ξ", "Xi"],
        Omi: ["ο", "Ómicron"],
        Pi: ["π", "Pi"],
        Rho: ["ρ", "Rho"],
        Sig: ["σ", "Sigma"],
        Tau: ["τ", "Tau"],
        Ups: ["υ", "Ípsilon"],
        Phi: ["φ", "Fi"],
        Chi: ["χ", "Ji"],
        Psi: ["ψ", "Psi"],
        Ome: ["ω", "Omega"],
      },
      /** Place of each letter in the Greek alphabet (same order as `greek`) */
      ordinals: [
        "primera",
        "segunda",
        "tercera",
        "cuarta",
        "quinta",
        "sexta",
        "séptima",
        "octava",
        "novena",
        "décima",
        "undécima",
        "duodécima",
        "decimotercera",
        "decimocuarta",
        "decimoquinta",
        "decimosexta",
        "decimoséptima",
        "decimoctava",
        "decimonovena",
        "vigésima",
        "vigesimoprimera",
        "vigesimosegunda",
        "vigesimotercera",
        "vigesimocuarta",
      ],
      /** Superscripts for "Gamma² Velorum" */
      superscripts: ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"],
      /** Catalog names: "29 Orionis", "29 Ori"; "HR 3803"; "HIP 46701" */
      flamsteed: (number, constellation) => `${number} ${constellation}`,
      hr: (number) => `HR ${number}`,
      hip: (number) => `HIP ${number}`,
      /** Color by spectral class (feminine: "una gigante anaranjada") */
      colors: {
        O: "azul",
        B: "blanco azulada",
        A: "blanca",
        F: "blanco amarillenta",
        G: "amarilla",
        K: "anaranjada",
        M: "roja",
      },
      /** What it is by luminosity class; "V" depends on the color: "enana amarilla", "estrella blanca" */
      kinds: {
        I: "supergigante",
        II: "gigante brillante",
        III: "gigante",
        IV: "subgigante",
        V: (letter) => (letter && "GKM".includes(letter) ? "enana" : "estrella"), // no letter: the size is not known
      },
      /** "Gigante anaranjada", "Estrella blanca" (subtitle, with "· en Orión") */
      kindColor: (kind, color) => (color ? `${kind} ${color}` : kind),
      subtitle: (kind, constellation) => `${kind} · en ${constellation}`,
      lives: {
        I: "Las supergigantes tienen mucha más masa que el Sol y viven poco: unas decenas de millones de años o menos.",
        II: "Es más grande y luminosa que una gigante común, pero menos que una supergigante.",
        III: "Ya gastó el hidrógeno de su centro y se infló hasta muchas veces el tamaño del Sol.",
        IV: "Se le está terminando el hidrógeno de su centro y empieza a agrandarse: con el tiempo será una gigante.",
        V: "Está en la etapa más larga de su vida, como el Sol: transforma hidrógeno en helio en su centro.",
      },
      whatTitle: "Qué es",
      /** "Es una gigante anaranjada (tipo K5 III)." */
      whatIs: (kindColor, code) => `Es una ${kindColor}${code ? ` (tipo ${code})` : ""}.`,
      /** The Sun's surface, for comparison: 5772 K (IAU 2015 Resolution B3), about 5500 °C */
      sunC: 5500,
      surface: (temp, comparison, color) =>
        `Su superficie está a unos ${temp} °C, ${comparison}${color ? `: por eso se ve ${color}` : ""}.`,
      likeSun: "casi como la del Sol",
      colderThanSun: "más fría que la del Sol (unos 5.500 °C)",
      hotterThanSun: "más caliente que la del Sol (unos 5.500 °C)",
      light: (years, year) => `La luz que ves salió de ella hace unos ${years} años, hacia ${year}.`,
      farLight:
        "Está tan lejos que su distancia no se conoce bien: a más de 1.000 años luz. La luz que ves salió de ella hace más de mil años.",
      /** Facts */
      temperature: "Temperatura",
      celsius: (value) => `${value} °C`,
      lightYears: (value) => `${value} años luz`,
      farLightYears: "más de 1.000 años luz",
      nameTitle: "Su nombre",
      catalogNameTitle: "Su nombre de catálogo",
      /** For a star with a proper name: "Su nombre de catálogo es α Carinae (Alfa Carinae)." */
      catalogName: (written, long) =>
        written === long ? `Su nombre de catálogo es ${long}.` : `Su nombre de catálogo es ${written} (${long}).`,
      noProperName: "No tiene nombre propio ni letra griega:",
      greekLetter: (symbol, name, ordinal) =>
        `${symbol} (${name.toLowerCase()}) es la ${ordinal} letra del alfabeto griego.`,
      /** "de la Quilla", "de Orión", "del Centauro" (not "de el Centauro") */
      of: (constellation) => `de ${constellation}`.replace(/^de el /, "del "),
      superscript: (sup, ofConstellation) =>
        `El ${sup} la distingue de otra estrella ${ofConstellation} con la misma letra.`,
      bayer:
        "Las estrellas de cada constelación se nombran con letras griegas, en general de la más brillante a la menos brillante: lo empezó Johann Bayer en 1603 y Nicolas-Louis de Lacaille lo completó en el cielo del sur, en el siglo XVIII.",
      flamsteedText: (number) =>
        `${number} es su número en el catálogo de John Flamsteed, publicado en 1725, que numera las estrellas de cada constelación de oeste a este.`,
      /** "Hydri quiere decir «de la Hidra Macho» en latín." */
      latin: (genitive, ofConstellation) => `${genitive} quiere decir «${ofConstellation}» en latín.`,
      hrText: (number) =>
        `No tiene nombre propio: se la conoce por números de catálogo. HR ${number} es su número en el Catálogo de Estrellas Brillantes, que reúne todas las que se ven a simple vista (HR viene de Harvard Revised, el catálogo de Harvard de 1908 en que se basa).`,
      hipText: (number) =>
        `No tiene nombre propio: HIP ${number} es su número en el catálogo del satélite Hipparcos, publicado en 1997.`,
    },
  },
};
