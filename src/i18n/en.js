// User-facing texts in English, with the same keys as es.js (a test checks
// that both files have the same shape). Code never contains these strings
// directly: src/i18n/index.js gives it one of the two files. The data files
// keep their texts by language, like { "es": "Sirio", "en": "Sirius" }:
// pick() chooses this file's language.

import constellations from "./constellations.en.js";
import constellationGenitives from "./constellationGenitives.js";

const LOCALE = "en-US";

const LANG = "en";

/** Number with a decimal point, like "4.2". */
const formatNumber = (value, digits) =>
  value.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** "1st", "2nd", "3rd", "4th", "11th", "21st"... */
const ordinal = (n) => {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th");
  return `${n}${suffix}`;
};

// The Bortle classes as "a … sky" (titles of the table in
// Wikipedia's "Bortle scale", oldid 1391377361; class 4.5 counts as 4)
const BORTLE_NAMES = {
  1: "an excellent dark-sky site",
  2: "a typical truly dark site",
  3: "a rural sky",
  4: "a rural/suburban transition",
  5: "a suburban sky",
  6: "a bright suburban sky",
  7: "a suburban/urban transition",
  8: "a city sky",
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
    /** "Tonight's sky seen from Montevideo" (place from place.names) */
    label: (place) => `Tonight's sky seen from ${place}`,
    /** The arrows at the edge, for screen readers: "Saturn, off the screen: go there" */
    arrowLabel: (name) => `${name}, off the screen: go there`,
  },

  // Where the sky is computed from: Montevideo or the phone's GPS
  place: {
    /** By location id (src/ui/placeChoice.js) */
    names: { montevideo: "Montevideo", gps: "your location" },
    /** The weather panel says where its forecast is for */
    forecastFor: { montevideo: "the FING", gps: "your location" },
    /** Coordinates with 2 decimals, like "34.92° S · 56.17° W" */
    coords: (latDeg, lonDeg) =>
      `${Math.abs(latDeg).toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}° ${latDeg < 0 ? "S" : "N"} · ` +
      `${Math.abs(lonDeg).toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}° ${lonDeg < 0 ? "W" : "E"}`,
  },
  // Cardinal points every 45°, starting at north and going east.
  cardinals: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"],
  // Solar System bodies, by Astronomy Engine id
  bodies: {
    Sun: "Sun",
    Moon: "Moon",
    Mercury: "Mercury",
    Venus: "Venus",
    Mars: "Mars",
    Jupiter: "Jupiter",
    Saturn: "Saturn",
    Uranus: "Uranus",
    Neptune: "Neptune",
  },
  // Jupiter's four big moons (the Galilean moons), by Astronomy Engine key
  jupiterMoons: { io: "Io", europa: "Europa", ganymede: "Ganymede", callisto: "Callisto" },
  /** Clock time in 24 h format, like "01:49", in the given time zone. */
  formatTime: (date, timeZone) =>
    date.toLocaleTimeString(LOCALE, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),

  /** Short date, like "Thu Dec 10", in the given time zone. */
  formatDay: (date, timeZone) =>
    date
      .toLocaleDateString(LOCALE, { timeZone, weekday: "short", day: "numeric", month: "short" })
      .replace(/[.,]/g, ""),

  /** Date without weekday, like "Dec 10", or "Dec 10 2025" with the year. */
  formatDate: (date, timeZone, withYear = false) =>
    date
      .toLocaleDateString(LOCALE, {
        timeZone,
        day: "numeric",
        month: "short",
        ...(withYear ? { year: "numeric" } : {}),
      })
      .replace(/[.,]/g, ""),

  // How to move around the sky, the first time (src/ui/sky/gestureCoach.js)
  coach: {
    steps: {
      drag: {
        touch: {
          title: "Look around",
          text: "Drag with one finger to turn the sky, as if you were moving your head.",
        },
        mouse: {
          title: "Look around",
          text: "Drag with the mouse to turn the sky, as if you were moving your head.",
        },
      },
      pinch: {
        touch: { title: "Zoom in and out", text: "Pinch with two fingers to get closer to a part of the sky." },
        mouse: {
          title: "Zoom in and out",
          text: "Use the mouse wheel (or two fingers on the trackpad) to get closer to a part of the sky.",
        },
      },
      tap: {
        touch: {
          title: "Tap what you see",
          text: "Tap a star, a planet or the Moon to see its card: what it is, when it rises and how to find it.",
        },
        mouse: {
          title: "Click what you see",
          text: "Click a star, a planet or the Moon to see its card: what it is, when it rises and how to find it.",
        },
      },
    },
    /** For screen readers, on the dots: "Step 1 of 3" */
    stepOf: (step, total) => `Step ${step} of ${total}`,
    skip: "Skip",
    next: "Next",
    start: "Start",
  },

  // Time control
  time: {
    panel: "Time control",
    now: "Now",
    nowLabel: "Back to the current time",
    // The night in 20 seconds
    play: "Play the night",
    pause: "Pause",
    live: "now",
    simulated: "simulated time",
    previousDay: "Previous day",
    nextDay: "Next day",
    slider: "Time of the sky: drag to move it forward or back",
    sunset: "sunset",
    dark: "dark",
    sunrise: "sunrise",
    /** Read by screen readers on the slider, e.g. "22:30, full darkness". */
    sliderValue: (time, dark) => (dark ? `${time}, full darkness` : time),
    // The row under the bar: what happens during the night (src/ui/time/barMarks.js).
    // A planet's mark is when it gets 10° high (or goes below that) in a dark sky.
    marks: {
      moonShort: (rise) => `Moon ${rise ? "↑" : "↓"}`,
      moonRise: (clock) => `${clock} · Moonrise`,
      moonSet: (clock) => `${clock} · Moonset`,
      planetShort: (name, rise) => `${name} ${rise ? "↑" : "↓"}`,
      planetRise: (name, clock) => `${clock} · ${name} comes into view (over 10° high)`,
      planetSet: (name, clock) => `${clock} · ${name} drops below 10° high`,
      // Short names under the bar; the others use the event's title ("Full Moon")
      eventShort: {
        issPass: "ISS",
        meteors: "Meteors",
        solarEclipse: "Eclipse",
        lunarEclipse: "Eclipse",
        conjunction: "Together",
      },
    },
  },

  selection: {
    /** Label for a star without a proper name, e.g. "Star · 4.2 mag". */
    unnamedStar: (mag) => `Star · ${mag} mag`,
  },
  // Satellites, by the ids in satellites.json
  satellites: {
    /** Written next to each one on the sky */
    short: { iss: "ISS", tiangong: "Tiangong", hubble: "Hubble" },
    /** Card title and search result */
    names: {
      iss: "International Space Station",
      tiangong: "Tiangong space station",
      hubble: "Hubble Space Telescope",
    },
    /** Other names the search also finds (in English and Spanish) */
    aliases: {
      iss: ["ISS", "EEI", "Estación Espacial Internacional"],
      tiangong: ["Tiangong", "CSS", "Tianhe", "Chinese Space Station", "estación china", "estación espacial china"],
      hubble: ["Hubble", "HST", "Telescopio espacial Hubble"],
    },
  },
  // Constellation names by IAU abbreviation, e.g. Car -> "Carina"
  constellations,
  /** Other names the search also finds, for the best-known constellations ("Southern Cross" for Crux) */
  constellationAliases: {
    Cru: ["Southern Cross"],
    UMa: ["Great Bear", "Big Dipper", "Plough"],
    UMi: ["Little Bear", "Little Dipper"],
    Sco: ["Scorpion"],
    Sgr: ["Archer", "Teapot"],
    Ori: ["Hunter"],
    CMa: ["Great Dog"],
    CMi: ["Little Dog"],
    Cen: ["Centaur"],
    Car: ["Keel"],
    Vel: ["Sails"],
    Pup: ["Stern"],
    Gem: ["Twins"],
    Tau: ["Bull"],
    Leo: ["Lion"],
    Cyg: ["Swan", "Northern Cross"],
    Lyr: ["Lyre"],
    Aql: ["Eagle"],
    TrA: ["Southern Triangle"],
    CrA: ["Southern Crown"],
    PsA: ["Southern Fish"],
  },
  /** The name on its own, to write it on the sky or list it: Car -> "Carina". */
  constellationName: (abbreviation) => constellations[abbreviation],
  // Latin genitives, for catalog names like "Beta Hydri"
  constellationGenitives,
  // Compass directions every 45°, starting at north and going east
  directions: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"],

  // Layers button and panel: buttons in a grid, in groups
  layers: {
    button: "Layers",
    title: "Layers",
    // The groups of the panel ("Learn" has the lines that teach)
    groups: {
      mode: "Mode",
      sky: "In the sky",
      learn: "Learn",
      view: "View",
      where: "Where you look from",
      language: "Language",
    },
    // Modes: one tap shows a set of layers (src/ui/layers/layers.js)
    modes: {
      simple: {
        name: "Simple",
        description: "just enough to start: stars, planets, constellations and their names.",
      },
      observe: {
        name: "Observe",
        description: "everything in the sky, also the Milky Way, deep sky objects and satellites.",
      },
      learn: {
        name: "Learn",
        description: "Observe plus the equator, the ecliptic and the meridian, the lines that show how the sky moves.",
      },
    },
    // Under the buttons: what the last one tapped shows (its description), or how they work
    tipHint: "Tap a mode, or a button to turn it on or off.",
    tipName: (name, on) => `${name}${on ? "" : " (off)"}:`,
    items: {
      names: { name: "Names", description: "the planets and the brightest stars" },
      planets: { name: "Planets", description: "the Sun, the Moon and the planets" },
      stars: { name: "Stars", description: "the 1,637 stars of the catalog" },
      milkyWay: {
        name: "Milky Way",
        description:
          "our galaxy seen from the inside: the light of billions of stars too faint to see one by one. It only shows under a really dark sky, far from the lights and with no Moon",
      },
      constellations: { name: "Constellations", description: "lines and names of all 88" },
      deepsky: { name: "Deep sky", description: "galaxies, star clusters and nebulae" },
      satellites: { name: "Satellites", description: "the ISS, China's Tiangong station and the Hubble telescope" },
      // The lines that teach
      equator: {
        name: "Equator",
        description:
          "the Earth's equator projected on the sky; it meets the horizon exactly east and west. The cross is the pole, the point the whole sky turns around",
      },
      ecliptic: {
        name: "Ecliptic",
        description:
          "the Sun's path among the stars over the year, with where it is on the first day of each month; the Moon and the planets always stay close to it",
      },
      meridian: {
        name: "Meridian",
        description:
          "the north–south line that passes right over your head (the zenith); every object is highest when it crosses it",
      },
      altAzGrid: {
        name: "Grid",
        description:
          "the altitude above the horizon (circles) and the azimuth, the direction counted from north toward east (lines), in degrees",
      },
      landscape: {
        name: "Landscape",
        description: "the rambla or the city in 3D, with its buildings; without it you see what is below the horizon",
      },
      // Not objects, the sky's color by the Sun's altitude
      skyColor: {
        name: "Sky color",
        description: "light blue by day and orange at sunset; when off, the sky always stays dark",
      },
      // The sky as the city's lights leave it
      city: {
        name: "City sky",
        description:
          "what the city lights let you see, from the world atlas of light pollution; when off, a truly dark sky.",
      },
    },
    /** After the city's sky description: "Here: stars down to magnitude 5.1, a bright suburban sky (Bortle 6)." */
    cityHere: ({ limitMag, bortle }) =>
      `Here: stars down to magnitude ${formatNumber(limitMag, 1)}, ${BORTLE_NAMES[bortle]} (Bortle ${bortle}).`,
    // Red night mode, with the view buttons
    night: { name: "Red mode", description: "everything in red, to protect your eyes in the dark" },
    /** "Landscape" description far from Montevideo, where there is no rambla */
    flatGround: "far from Montevideo, flat ground; without it you see what is below the horizon",
    // Where the sky is seen from: the two landscapes and the GPS in one choice of three buttons
    place: {
      options: { fing: "Parque Rodó", mirador: "Lookout", gps: "My location" },
      where: {
        fing: "Parque Rodó waterfront, in front of the Engineering School",
        mirador: "City Hall lookout (Intendencia), 22nd floor, 80 m up",
      },
      /** Under the buttons with "My location": "34.92° S · 56.17° W · 3 km from the FING" */
      here: (coords, km) =>
        `${coords} · ${km < 1 ? "less than 1 km" : `${km.toLocaleString(LOCALE)} km`} from the FING`,
      refresh: "Update",
      refreshLabel: "Ask the GPS for the location again",
      searching: "Finding your location…",
      errors: {
        unsupported: "This browser cannot give your location.",
        denied: "No permission to use your location. You can allow it in the browser's settings.",
        unavailable: "Could not find where you are. Try again, preferably outdoors.",
        polar: "Astereon does not work this close to the poles yet (more than 65° of latitude).",
      },
    },
    // The language of the app: each name written in its own language
    languages: { es: "Español", en: "English" },
    // Every source and license (star catalog, names, fonts, photos, map data)
    allCredits: "Credits and sources",
    allCreditsUrl: "https://github.com/eltruji04/astereon#data",
    // Credit required by OpenStreetMap's license for the landscapes
    landscapeCredit: "Landscapes: © OpenStreetMap contributors",
    landscapeCreditUrl: "https://www.openstreetmap.org/copyright",
    // The Mirador's terrain: the full notice its license asks for is in the README (linked)
    terrainCredit: "Lookout terrain: Copernicus WorldDEM-30, © DLR e.V. and © Airbus (ESA and European Union)",
    terrainCreditUrl: "https://github.com/eltruji04/astereon#data",
    // Installing the app: only when the browser allows it, a small button at the bottom
    install: {
      button: "Install app",
      label: "Install Astereon: it opens like an app and the sky works without internet",
    },
  },

  // Names and marks of the lines that teach, written on the sky
  referenceLines: {
    equator: "CELESTIAL EQUATOR",
    ecliptic: "ECLIPTIC · the Sun's path",
    meridian: "MERIDIAN · highest point",
    // Shorter names, where the long ones do not fit
    short: { equator: "EQUATOR", ecliptic: "ECLIPTIC", meridian: "MERIDIAN" },
    southPole: "South celestial pole",
    northPole: "North celestial pole",
    zenith: "Zenith",
    /** Where the Sun is on the 1st of a month (0 = January): "☉ Jan" */
    month: (month) =>
      `☉ ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month]}`,
    /** Grid degrees: "30°" */
    degrees: (deg) => `${deg}°`,
  },

  // Search button and panel
  search: {
    button: "Search",
    title: "Search the sky",
    placeholder: "Planet, star, constellation, nebula or satellite",
    results: "Results",
    noResults: (query) =>
      `Nothing called "${query}". You can search for the Sun, the Moon, the planets, the named stars, the constellations, some galaxies, clusters and nebulae, and the ISS, Tiangong and Hubble.`,
    /** Under each star: "Star · in Canis Major" (bodies use card.bodyTypes) */
    star: "Star",
    starIn: (constellation) => `Star · in ${constellation}`,
    constellation: "Constellation",
    /** Right side of each result: where it is at the time shown */
    altitude: (deg) => `${deg}°`,
    belowHorizon: "below the horizon",
    /** After flying to an object the landscape hides (the dashed ring shows where it is) */
    hiddenBelow: (name) => `${name} is below the horizon`,
    hiddenBehind: (name) => `${name} is behind the landscape`,
    openCard: "See card",
    closeMessage: "Close the message",
  },

  // Guided tours: the app goes from one object to the
  // next and says why each one is worth a look
  tours: {
    button: "Tours",
    buttonLabel: "Guided tours",
    title: "Tours",
    intro: "The app takes you from one object to the next and tells you why it is worth a look.",
    seasonGroup: (place) => `For this time of year, from ${place}`,
    themesGroup: "By theme",
    /** Under the list's title when the tours show another time: by day, the coming night */
    moment: (time) => `With tonight's sky at ${time}.`,
    momentOther: (day, time) => `With the sky of ${day} at ${time}.`,
    names: {
      /** "The December sky" */
      season: (month) => `The ${month} sky`,
      planets: "Tonight's planets",
      brightest: "The brightest stars",
      nearest: "The nearest stars",
      deepsky: "Nebulae, clusters and galaxies",
      colors: "The colors of the stars",
      pole: { south: "How to find south", north: "How to find north" },
    },
    /** Under the pole tour's name (the others list their first stops) */
    poleDescription: { south: "With the Southern Cross and the Pointers", north: "With the Big Dipper and Polaris" },
    /** The first stops' names: "Sirius, Canopus, Rigel…" */
    examples: (names, more) => `${names.join(", ")}${more ? "…" : ""}`,
    stops: (count) => (count === 1 ? "1 stop" : `${count} stops`),
    none: "None of them can be seen now",
    /** The card */
    count: (index, total) => `${index} / ${total}`,
    progress: (index, total) => `Stop ${index} of ${total}`,
    previous: "Previous",
    next: "Next",
    finish: "Finish",
    openCard: "See card",
    close: "Leave the tour",
    /** "Star · toward the east · 42° high" (and " · at 22:30" when the sky shows another time) */
    where: (direction, altDeg) => `toward the ${direction} · ${altDeg}° high`,
    below: "below the horizon",
    atTime: (time) => `at ${time}`,
    point: "Point in the sky",
    /** Why now: when it is highest during the night (worded to fit any object: "the Pleiades", "the Moon") */
    culminates: (time, altDeg) => `Its best moment tonight: at ${time}, when it is highest (${altDeg}° high).`,
    culminated: (time, altDeg) => `Its best moment was at ${time}, ${altDeg}° high: better not to wait.`,
    falling: "Its best moment is at dusk: better not to wait.",
    rising: "Its best moment is before dawn: the later, the better.",
    faint: "It cannot be seen with the naked eye: you need binoculars.",
    /** Brightest stars: magnitude like "−1.4" */
    brightestFirst: (mag) =>
      `The brightest of the ones in view now: magnitude ${mag} (the lower the number, the brighter).`,
    brightestRank: (rank, mag) => `The ${ordinal(rank)} brightest of the ones in view now: magnitude ${mag}.`,
    /** Nearest stars: distance like "8.6" */
    nearestFirst: (lightYears) => `The nearest of the ones in view now: it is ${lightYears} light-years away.`,
    nearestRank: (lightYears) => `It is ${lightYears} light-years away.`,
    colorsFirst: "A star's color tells how hot its surface is: blue stars are the hottest and red ones the coolest.",
    /** Finding the south or the north: titles and texts of each step */
    pole: {
      south: {
        titles: ["The Southern Cross", "The Pointers", "The south celestial pole", "South"],
        texts: [
          () =>
            "Four bright stars in the shape of a cross: it is the smallest of the 88 constellations. Its long bar, from Gacrux to Acrux, points toward the south pole of the sky.",
          () =>
            "Rigil Kentaurus and Hadar, next to the Cross, are the Pointers: they show where it is. They help you not to confuse it with the False Cross, a similar and larger group of stars with no pointers.",
          (altDeg) =>
            `Extend the long bar of the Cross about four and a half times: you reach the south celestial pole, a spot with no bright stars that the whole sky turns around. It is ${altDeg}° high, the same as your latitude.`,
          () =>
            "Go straight down from the pole to the horizon: that is south. This way you can find it without a compass.",
        ],
      },
      north: {
        titles: ["The Big Dipper", "The Pointers", "Polaris", "North"],
        texts: [
          () =>
            "Seven bright stars of Ursa Major make the Big Dipper, also called the Plough. Two of them guide you to the north.",
          () =>
            "Merak and Dubhe, the edge of the Dipper, are the Pointers: extend the line between them about five times.",
          (altDeg) =>
            `You reach Polaris, the North Star, less than 1° from the north celestial pole: while the whole sky turns, it barely moves. It is ${altDeg}° high, the same as your latitude.`,
          () =>
            "Go straight down from Polaris to the horizon: that is north. This way you can find it without a compass.",
        ],
      },
    },
  },

  // Pointing the phone at the sky: the sky follows the
  // phone, over the app's drawing or over the camera
  pointing: {
    /** The button: its words, and its full name for screen readers */
    buttonShort: "Point",
    button: "Point at the sky",
    /** The first night, an invitation over the sky (src/ui/point/pointInvite.js) */
    invite: {
      title: "Which star is that?",
      text: "Hold your phone up to the sky and Astereon tells you the name of what you are looking at.",
      try: "Try it",
      later: "Not now",
      laterMessage: "Whenever you like, tap Point",
    },
    close: "Stop pointing",
    adjust: "Adjust",
    done: "Done",
    /** "Drawing | Camera": what is behind the sky */
    modesLabel: "Background",
    modes: { drawing: "Drawing", camera: "Camera" },
    /** At the top: where the phone points, "ENE 68°" and "altitude 34°" */
    headingLabel: (direction, azDeg, altDeg) => `Pointing ${direction}, ${azDeg}°, ${altDeg}° high`,
    azimuth: (direction, deg) => `${direction} ${deg}°`,
    altitude: (deg) => `altitude ${deg}°`,
    directions: ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"],
    /** Under the circle in the middle: what is there */
    centerLabel: "In the center",
    waiting: "Move the phone a little…",
    hint: "Move the phone · two fingers to zoom",
    hintCamera: "Tap a star to see its card",
    farAway: "Far from Montevideo the compass may be further off: tap Adjust",
    noNorth: "This browser does not say where north is: tap Adjust",
    /** "Adjust": the finger drags the drawing onto the real sky */
    adjusting: "Drag the drawing until the Moon or a bright star sits on the real one",
    adjustingNoCamera: "Drag the drawing until it matches what you see around the phone",
    adjusted: (deg) => (deg === 0 ? "Done: the compass was right" : `Done: the compass was off by ${deg}°`),
    noSensor: "This device has no compass: it cannot point at the sky.",
    sensorDenied: "Without permission for the motion sensors it cannot point at the sky.",
    cameraDenied: "No permission for the camera: the drawing stays.",
    noCamera: "Could not open the camera: the drawing stays.",
  },

  // Events: the next 3 months seen from the chosen place. The panel also
  // has the news, in a second tab.
  events: {
    button: "Events",
    /** For screen readers: the button opens both tabs */
    buttonLabel: "Events and news",
    title: "Events and news",
    tabs: { events: "Events", news: "News" },
    subtitle: (place) => `The next 3 months, seen from ${place}`,
    none: "No events in the next 3 months.",
    hint: "Tap an event to see the sky at that moment.",
    sources:
      "Meteor showers: International Meteor Organization calendar. Eclipses, Moon phases and conjunctions: computed by the app and checked against NASA and the US Naval Observatory.",
    // Meteor showers
    meteors: (name) => `Meteor shower: ${name}`,
    rate: (count) => `up to about ${count} per hour under a very dark sky (in the city, far fewer)`,
    variable: "variable activity, hard to predict",
    radiant: (deg) => `radiant at ${deg}°`,
    moonBright: (pct) => `Moon ${pct}% lit: it gets in the way`,
    moonDark: "no Moon in the way",
    // Moon phases
    fullMoon: "Full Moon",
    fullMoonDetail: "The Moon lights up the whole night: fewer stars can be seen",
    newMoon: "New Moon",
    newMoonDetail: "A night without Moon: the best for faint objects",
    // Eclipses
    solarEclipse: (kind) => `${kind} solar eclipse`,
    solarKinds: { partial: "Partial", annular: "Annular", total: "Total" },
    solarEclipseDetail: (begin, end, pct) =>
      `${begin} to ${end} · up to ${pct}% of the Sun covered · never look at it without an eclipse filter`,
    lunarEclipse: (kind) => `${kind} lunar eclipse`,
    lunarKinds: { penumbral: "Penumbral", partial: "Partial", total: "Total" },
    lunarEclipseDetail: (begin, end, penumbral) =>
      `${begin} to ${end}${penumbral ? " · the Moon only darkens slightly" : ""}`,
    // Conjunctions
    conjunction: (a, b) => `${a} and ${b}, very close together`,
    conjunctionDetail: (deg, direction, alt) => `${deg}° apart · in the ${direction}, ${alt}° high`,
    bodyNames: {
      Moon: "The Moon",
      Mercury: "Mercury",
      Venus: "Venus",
      Mars: "Mars",
      Jupiter: "Jupiter",
      Saturn: "Saturn",
      Uranus: "Uranus",
      Neptune: "Neptune",
    },
    // ISS
    issPass: "The ISS passes over",
    issPassDetail: (start, end, deg, direction) => `${start} to ${end} · up to ${deg}° · in the ${direction}`,
  },

  // Add to calendar: the button at the right of each event
  calendar: {
    /** For screen readers */
    add: (title) => `Add to calendar: ${title}`,
    google: "Google Calendar",
    ics: ".ics file",
    /** When the .ics file's alarm rings, by kind of event (no entry: no alarm) */
    alarms: {
      issPass: "15 min before",
      solarEclipse: "1 h before",
      lunarEclipse: "1 h before",
      conjunction: "at sunset",
      meteors: "at sunset",
    },
    note: (alarm) =>
      alarm
        ? `With the .ics file, your calendar reminds you ${alarm}. Google Calendar uses your usual reminder.`
        : "It is added as an all-day event, with no alarm.",
    /** Inside the calendar entry */
    entryNote: (place) => `Seen from ${place}, computed by Astereon:`,
    issNote: "Check the time in Astereon on the same day: the ISS's orbit can change a little.",
  },

  // Notices while the app is open
  notices: {
    see: "See",
    close: "Close the notice",
    issSoon: (min) => `The ISS passes over in ${min} min`,
    issNow: "The ISS is passing over now",
    issDetail: (direction, deg) => `appears in the ${direction} · up to ${deg}°`,
    soon: (min, title) => `In ${min} min · ${title}`,
    now: (title) => `Now · ${title}`,
    tonight: (title) => `Tonight · ${title}`,
    conjunctionDetail: (time, direction) => `best at ${time}, toward the ${direction}`,
    meteorsDetail: (time) => `peak night · best around ${time}`,
  },

  // News: the second tab of the events panel
  news: {
    subtitle: "The latest from NASA, ESO and NOIRLab",
    loading: "Loading news…",
    none: "Could not load the news. Try again with an internet connection.",
    hint: "Tap a news item to read it in full on its site.",
    sources:
      "Sources: NASA Science (public domain), ESO and NOIRLab (CC BY 4.0). Each photo is the one its site publishes with the news.",
  },

  // Tonight in 30 seconds: the night's note and what is worth seeing
  // The sky of a special date: the date panel and the pictures
  specialDate: {
    /** The date of the time control is a button that opens the panel */
    editDate: "Choose a date",
    pickTitle: "Choose a date",
    pickHint: (minYear, maxYear) => `Forward or back in time, from ${minYear} to ${maxYear}`,
    day: "Day",
    month: "Month",
    year: "Year",
    time: "Time",
    months: [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ],
    today: "Today",
    hundredYears: "100 years ago",
    nextEclipse: "Next eclipse",
    noEclipse: "No eclipses visible from here in the next 3 years",
    badYear: (minYear, maxYear) => `The year has to be between ${minYear} and ${maxYear}`,
    go: "Go to that date",
    close: "Close",
    change: "Change date",
    /** "Sunday, July 20, 1969" */
    longDate: (date, timeZone) =>
      date.toLocaleDateString(LOCALE, {
        timeZone,
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    /** "July 20, 1969" */
    plainDate: (date, timeZone) =>
      date.toLocaleDateString(LOCALE, { timeZone, day: "numeric", month: "long", year: "numeric" }),
    /** "20:30 · Montevideo" */
    subtitle: (time, place) => `${time} · ${place}`,
    skyTitle: "That day in the sky",
    historyTitle: "That day in history",
    exact: "That same day",
    /** "Other years on July 20" */
    sameDay: (day, month) => `Other years on ${month} ${day}`,
    nearbyTitle: "Close to that date",
    nearby: (days) =>
      Math.abs(days) === 1
        ? days > 0
          ? "1 day later"
          : "1 day earlier"
        : days > 0
          ? `${days} days later`
          : `${-days} days earlier`,
    noHistory: "We found nothing important in the history of astronomy close to this date.",
    readMore: "Read more",
    historySource: "Dates checked against Wikidata and the linked sources",
    makeImage: "Make a picture of that day's sky",
    makeImageHint: "Postcard, sky chart or story, to save, print or share",
  },
  exportImage: {
    /** "The sky on July 20, 1969" */
    title: (date) => `The sky on ${date}`,
    making: "Making the pictures…",
    formats: { postal: "Postcard", chart: "Chart", story: "Story" },
    formatHints: {
      postal: "4:5 · for social media",
      chart: "The whole sky · to print",
      story: "9:16 · status and stories",
    },
    choose: "Choose the one you want",
    download: "Download",
    share: "Share",
    close: "Close",
    placeCredit: "Place name: © OpenStreetMap contributors",
    shareText: (date, place) => `The sky of ${place} on ${date}, with Astereon`,
    brand: "Astereon",
    /** "astereon-1969-07-20-postal.jpg" */
    fileName: (day, format) => `astereon-${day}-${format}.jpg`,
    // Inside the pictures
    skyOf: (place) => `The sky of ${place}`,
    specialDate: "A special date",
    thatDay: (title) => `That day: ${title}`,
    /** "1976 · Viking 1 lands on Mars" */
    otherYear: (year, title) => `${year} · ${title}`,
    /** What is in the middle of the picture */
    moon: (waxing, pct, direction) => `${waxing ? "Waxing" : "Waning"} Moon (${pct}%), in the ${direction}`,
    body: (name, direction) => `${name}, in the ${direction}`,
    near: (name, deg) => `${name} ${deg}° away`,
    eclipse: { solarEclipse: "Solar eclipse", lunarEclipse: "Lunar eclipse" },
    constellation: (name) => name,
    /** The picture faces somewhere without anything special: "The sky toward the south" */
    toward: (direction) => `The sky toward the ${direction}`,
  },
  tonight: {
    button: "Tonight",
    /** "Tonight · Fri Dec 11" (the coming night) or "The night of Sat Dec 12" (another one) */
    title: (day) => `Tonight · ${day}`,
    titleOther: (day) => `The night of ${day}`,
    levels: {
      great: "A very good night",
      good: "A good night",
      fair: "A fair night",
      poor: "A poor night for the sky",
    },
    noForecast: "No forecast yet",
    /** The note: "Clear sky, a very thin Moon and 6 h of full darkness (21:38 to 03:38)." */
    note: (sky, moon, dark) => `${sky ? `${sky}, ` : ""}${moon} and ${dark}.`,
    skies: {
      clear: "clear sky",
      few: "few clouds",
      broken: "clouds on and off",
      overcast: "overcast sky",
    },
    rain: (pct) => ` (${pct}% chance of rain)`,
    moons: {
      thin: (pct) => `a very thin Moon (${pct}%)`,
      down: () => "no Moon during the dark hours",
      setsEarly: (pct, time) => `the Moon (${pct}%) sets at ${time}`,
      risesLate: (pct, time) => `the Moon (${pct}%) rises at ${time}`,
      bright: (pct) => `a bright Moon (${pct}%) most of the night`,
      dim: (pct) => `a ${pct}% Moon for a good part of the night`,
    },
    dark: (hours, from, to) => `${hours} h of full darkness (${from} to ${to})`,
    hours: (hours) => `${hours} h`,
    best: (from, to) => `Best: from ${from} to ${to}`,
    noBest: "No clear dark hours",
    noBestMoon: "Clear, but with the Moon up in every dark hour",
    // Short facts
    factDark: "Dark",
    factMoon: "Moon",
    factClouds: "Clouds",
    cloudsTitle: "Clouds hour by hour",
    cloudsLegend: "Clouds hour by hour · highlighted, the hours of full darkness",
    seeHours: "See the night hour by hour",
    // What is worth seeing
    highlightsTitle: "To see",
    nothing: "Tonight neither the Moon nor the planets can be seen.",
    planetDetail: (from, to, direction, alt) => `${from} to ${to} · in the ${direction}, up to ${alt}°`,
    // Uranus and Neptune
    withBinoculars: "with binoculars",
    moonTitle: (waxing, pct) => `${waxing ? "Waxing" : "Waning"} Moon (${pct}%)`,
    moonDetail: (from, to, direction) => `${from} to ${to} · in the ${direction}`,
    moonSets: (time, direction) => `sets at ${time}, in the ${direction}`,
    hint: "Tap something to see it in the sky.",
    seeSky: "See the sky",
  },

  // Weather: summary at the top left and the night hour by hour
  weather: {
    percent: (value) => `${value}%`,
    degrees: (value) => `${value}°`,
    /** Read by screen readers on the summary */
    chipLabel: (time, cloud, rain, temp) =>
      `Weather at ${time}: clouds ${cloud}, rain ${rain}, ${temp}. Tap to see the night's summary`,
    noForecast: "No forecast",
    noForecastLabel: "No forecast for this time. Tap to see the night's summary",
    noForecastLong: "The forecast goes up to a week ahead: there is none for this night yet.",
    /** "Weather the night of Fri Dec 11" */
    title: (day) => `Weather the night of ${day}`,
    subtitle: (place, day, time) => `Forecast for ${place} · updated ${day} at ${time}`,
    columns: { hour: "Time", cloud: "Clouds", rain: "Rain", temp: "Temp.", wind: "Wind km/h" },
    pickHour: (time) => `See the sky at ${time}`,
    pickHint: "Tap an hour to see the sky at that moment.",
    // Required by Open-Meteo's license (CC BY 4.0): a link next to its data
    credit: "Weather data: Open-Meteo.com",
    creditUrl: "https://open-meteo.com/",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  },

  // Object card
  card: {
    label: "Object card",
    close: "Close",
    unnamedStar: "Unnamed star",
    /** Subtitles, e.g. "Star · in Carina", "Planet · in Sagittarius". */
    starSubtitle: (constellation) => `Star · in ${constellation}`,
    bodySubtitle: (type, constellation) => `${type} · in ${constellation}`,
    bodyTypes: {
      Sun: "Star",
      Moon: "Natural satellite",
      Mercury: "Planet",
      Venus: "Planet",
      Mars: "Planet",
      Jupiter: "Planet",
      Saturn: "Planet",
      Uranus: "Planet",
      Neptune: "Planet",
    },
    // Deep-sky objects, by the type in deepsky.json
    deepSkyTypes: {
      galaxy: "Galaxy",
      globular: "Globular cluster",
      open: "Open cluster",
      nebula: "Nebula",
    },
    // Satellites
    satelliteTypes: { iss: "Space station", tiangong: "Space station", hubble: "Space telescope" },
    /** "Space station · in orbit at 415 km" */
    satelliteSubtitle: (type, km) => `${type} · in orbit at ${km} km`,
    satellite: {
      sunlit: "in sunlight",
      inShadow: "in the Earth's shadow",
      belowHorizon: "below the horizon",
      /** Speed, e.g. "27,600 km/h" */
      speed: (value) => `${value} km/h`,
      /** When the orbit data was made, e.g. "Thu Dec 10 · 10:13" */
      elementsDate: (day, time) => `${day} · ${time}`,
      passesTitle: "Next visible passes",
      /** One pass: "22:58 → 23:00 · up to 20° · from southwest to southeast" */
      pass: (times, deg, from, to) => `${times} · up to ${deg}° · from ${from} to ${to}`,
      /** A short pass that stays on one side: "22:58 → 23:00 · up to 20° · in the south" */
      passOneSide: (times, deg, direction) => `${times} · up to ${deg}° · in the ${direction}`,
      /** When it can be seen: "22:58 → 23:00", or one time if it lasts less than a minute */
      passTimes: (start, end) => (start === end ? start : `${start} → ${end}`),
      noPasses: (place) => `It does not pass in view of ${place} in the next 10 days.`,
      passesNote:
        "A visible pass: more than 10° above the horizon, with a dark sky and the satellite lit by the Sun. It crosses the sky in a few minutes, like a star that does not twinkle.",
      tooOld: "Its orbit data is more than 30 days old: we cannot tell well where it is.",
      // How to observe it
      howToLit: (when, direction, deg) =>
        `${when} it is in the ${direction}, ${deg}° above the horizon, and in sunlight: it looks like a moving dot that does not twinkle.`,
      howToShadow: (when, direction, deg) =>
        `${when} it is in the ${direction}, ${deg}° above the horizon, but in the Earth's shadow: it cannot be seen.`,
      howToDown: (when) => `${when} it is below the horizon.`,
      whyTwilight:
        "It is best seen a while after sunset or before sunrise: the sky is already dark, but up there the Sun still shines on it. Around midnight it is usually in the Earth's shadow.",
    },
    // Jupiter's four big moons
    moon: {
      /** "Moon of Jupiter · in Cancer" */
      subtitle: (constellation) => `Moon of Jupiter · in ${constellation}`,
      whereLabel: "Next to Jupiter",
      sides: { east: "east", west: "west", north: "north", south: "south" },
      /** "3.2′ east" */
      apart: (distance, side) => `${distance} ${side}`,
      arcsec: (value) => `${value}″`,
      behind: "behind Jupiter",
      inShadow: "in Jupiter's shadow",
      inFront: "in front of Jupiter",
      diameter: "Diameter",
      period: "Once around Jupiter",
      days: (value) => `${value} days`,
      howToUp: (when, direction, deg) =>
        `${when} Jupiter is in the ${direction}, ${deg}° above the horizon. With binoculars resting on something steady, its moons show as little dots in a line beside it.`,
      /** "This moon can't be seen: it is behind Jupiter." */
      notSeen: (where) => `This moon can't be seen: it is ${where}.`,
    },
    facts: {
      brightness: "Brightness",
      lit: "Illuminated",
      altitudeNow: "Altitude now",
      altitudeAt: (time) => `Altitude at ${time}`,
      sets: "Sets",
      rises: "Rises",
      visible: "Visible",
      highest: "Highest point",
      distance: "Distance",
      size: "Size",
      sunlight: "Sunlight",
      heightKm: "Height above the Earth",
      speed: "Speed",
      elements: "Orbit data",
    },
    allNight: "all night",
    untilDawn: "until dawn",
    notTonight: "not tonight",
    magnitude: (mag) => `${mag} mag`,
    degrees: (deg) => `${deg}°`,
    percent: (value) => `${value}%`,
    au: (value) => `${value} AU`,
    km: (value) => `${value} km`,
    /** Apparent sizes: "2.5°", "10.8° × 9.2°", "32′", "45′ × 30′" */
    sizeDegrees: (value) => `${value}°`,
    sizeDegrees2: (long, short) => `${long}° × ${short}°`,
    sizeArcmin: (value) => `${value}′`,
    sizeArcmin2: (long, short) => `${long}′ × ${short}′`,
    /** "51° · southeast" */
    altitudeDirection: (deg, direction) => `${deg}° · ${direction}`,
    /** "01:49 · 72°" */
    timeAltitude: (time, deg) => `${time} · ${deg}°`,
    howToTitle: "How to observe it",
    // After "How to observe it", in the cards that have one (Jupiter's moons)
    curiousTitle: "A curious fact",
    /** "Now", or "At 03:00" when another time was picked with the time control. */
    when: (time) => (time ? `At ${time}` : "Now"),
    howToUp: (when, direction, deg) => `${when} it is in the ${direction}, ${deg}° above the horizon.`,
    howToDown: (when) => `${when} it is below the horizon.`,
    highestPast: (time) => `It was at its highest point at ${time}.`,
    highestNext: (time) => `It will be at its highest point at ${time}.`,
    sunWarning: "Never look straight at the Sun, not even with binoculars or a telescope: it damages your eyes.",
    /** Under the photo: "Photo: NASA · Public domain" */
    photoCredit: (credit, license) => `Photo: ${credit} · ${license}`,
    // License codes in cards.json that need a translation; the rest (like
    // "CC BY 4.0") are shown as they are
    licenses: { "public-domain": "Public domain", CC0: "CC0 (public domain)" },
    learnMore: "Learn more",
    newTab: "(opens in a new tab)",
    // The object's path during the night, drawn on the sky
    path: { show: "See its path tonight", hide: "Hide its path" },

    // What a star is and where its name comes from
    star: {
      /**
       * The Greek letters of HYG's catalog names ("Bet" in "Bet Hyi"), in
       * alphabet order: symbol and English name ("Chi Carinae", "Nu Puppis").
       */
      greek: {
        Alp: ["α", "Alpha"],
        Bet: ["β", "Beta"],
        Gam: ["γ", "Gamma"],
        Del: ["δ", "Delta"],
        Eps: ["ε", "Epsilon"],
        Zet: ["ζ", "Zeta"],
        Eta: ["η", "Eta"],
        The: ["θ", "Theta"],
        Iot: ["ι", "Iota"],
        Kap: ["κ", "Kappa"],
        Lam: ["λ", "Lambda"],
        Mu: ["μ", "Mu"],
        Nu: ["ν", "Nu"],
        Xi: ["ξ", "Xi"],
        Omi: ["ο", "Omicron"],
        Pi: ["π", "Pi"],
        Rho: ["ρ", "Rho"],
        Sig: ["σ", "Sigma"],
        Tau: ["τ", "Tau"],
        Ups: ["υ", "Upsilon"],
        Phi: ["φ", "Phi"],
        Chi: ["χ", "Chi"],
        Psi: ["ψ", "Psi"],
        Ome: ["ω", "Omega"],
      },
      /** Place of each letter in the Greek alphabet (same order as `greek`) */
      ordinals: [
        "first",
        "second",
        "third",
        "fourth",
        "fifth",
        "sixth",
        "seventh",
        "eighth",
        "ninth",
        "tenth",
        "eleventh",
        "twelfth",
        "thirteenth",
        "fourteenth",
        "fifteenth",
        "sixteenth",
        "seventeenth",
        "eighteenth",
        "nineteenth",
        "twentieth",
        "twenty-first",
        "twenty-second",
        "twenty-third",
        "twenty-fourth",
      ],
      /** Superscripts for "Gamma² Velorum" */
      superscripts: ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"],
      /** Catalog names: "29 Orionis", "29 Ori"; "HR 3803"; "HIP 46701" */
      flamsteed: (number, constellation) => `${number} ${constellation}`,
      hr: (number) => `HR ${number}`,
      hip: (number) => `HIP ${number}`,
      /** Color by spectral class ("an orange giant") */
      colors: {
        O: "blue",
        B: "blue-white",
        A: "white",
        F: "yellow-white",
        G: "yellow",
        K: "orange",
        M: "red",
      },
      /** What it is by luminosity class; "V" depends on the color: "yellow dwarf", "white star" */
      kinds: {
        I: "supergiant",
        II: "bright giant",
        III: "giant",
        IV: "subgiant",
        V: (letter) => (letter && "GKM".includes(letter) ? "dwarf" : "star"), // no letter: the size is not known
      },
      /** "Orange giant", "White star" (subtitle, with "· in Orion") */
      kindColor: (kind, color) => (color ? `${color} ${kind}` : kind),
      subtitle: (kind, constellation) => `${kind} · in ${constellation}`,
      lives: {
        I: "Supergiants have much more mass than the Sun and live short lives: a few tens of millions of years or less.",
        II: "It is bigger and brighter than an ordinary giant, but less so than a supergiant.",
        III: "It has used up the hydrogen in its core and has swollen to many times the size of the Sun.",
        IV: "It is running out of hydrogen in its core and starting to grow: in time it will be a giant.",
        V: "It is in the longest stage of its life, like the Sun: it turns hydrogen into helium in its core.",
      },
      whatTitle: "What it is",
      /** "It is an orange giant (type K5 III)." */
      whatIs: (kindColor, code) =>
        `It is ${/^[aeiou]/i.test(kindColor) ? "an" : "a"} ${kindColor}${code ? ` (type ${code})` : ""}.`,
      /** The Sun's surface, for comparison: 5772 K (IAU 2015 Resolution B3), about 5500 °C */
      sunC: 5500,
      surface: (temp, comparison, color) =>
        `Its surface is at about ${temp} °C, ${comparison}${color ? `: that is why it looks ${color}` : ""}.`,
      likeSun: "almost like the Sun's",
      colderThanSun: "cooler than the Sun's (about 5,500 °C)",
      hotterThanSun: "hotter than the Sun's (about 5,500 °C)",
      light: (years, year) => `The light you see left it about ${years} years ago, around ${year}.`,
      farLight:
        "It is so far away that its distance is not well known: more than 1,000 light-years. The light you see left it over a thousand years ago.",
      /** Facts */
      temperature: "Temperature",
      celsius: (value) => `${value} °C`,
      lightYears: (value) => `${value} light-years`,
      farLightYears: "more than 1,000 light-years",
      nameTitle: "Its name",
      catalogNameTitle: "Its catalog name",
      /** For a star with a proper name: "Its catalog name is α Carinae (Alpha Carinae)." */
      catalogName: (written, long) =>
        written === long ? `Its catalog name is ${long}.` : `Its catalog name is ${written} (${long}).`,
      noProperName: "It has no proper name or Greek letter:",
      greekLetter: (symbol, name, ordinal) =>
        `${symbol} (${name.toLowerCase()}) is the ${ordinal} letter of the Greek alphabet.`,
      /** "of Carina", "of Orion" */
      of: (constellation) => `of ${constellation}`,
      superscript: (sup, ofConstellation) =>
        `The ${sup} tells it apart from another star ${ofConstellation} with the same letter.`,
      bayer:
        "The stars of each constellation are named with Greek letters, usually from the brightest to the faintest: Johann Bayer started it in 1603, and Nicolas-Louis de Lacaille completed it for the southern sky in the 18th century.",
      flamsteedText: (number) =>
        `${number} is its number in John Flamsteed's catalog, published in 1725, which numbers the stars of each constellation from west to east.`,
      /** "Hydri means “of Hydrus” in Latin." */
      latin: (genitive, ofConstellation) => `${genitive} means “${ofConstellation}” in Latin.`,
      hrText: (number) =>
        `It has no proper name: it is known by catalog numbers. HR ${number} is its number in the Bright Star Catalogue, which lists every star visible to the naked eye (HR stands for Harvard Revised, the 1908 Harvard catalog it is based on).`,
      hipText: (number) =>
        `It has no proper name: HIP ${number} is its number in the catalog of the Hipparcos satellite, published in 1997.`,
    },
  },
};
