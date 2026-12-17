/**
 * Names and facts for every star, also the ~1240
 * without a proper name.
 *
 * - A catalog name, as astronomers call it: the Greek letter and the
 *   constellation ("β Hyi", Beta Hydri), else the Flamsteed number
 *   ("29 Ori", 29 Orionis), else the Bright Star Catalogue number
 *   ("HR 3803") or, last, Hipparcos ("HIP 46701").
 * - What kind of star it is, its temperature and distance, and where its
 *   name comes from, as ready-to-show text for the card.
 *
 * Pure functions (no page elements): tested in tests/ui/card/starText.test.js.
 */

import { kelvinToCelsius, lightYears, parseSpectralType, temperatureK } from "../../astro/stellar.js";

/** Farther than this, Hipparcos parallaxes are too uncertain to give a number (tests/data/starFacts.test.js). */
export const MAX_DISTANCE_LY = 1000;

/** "Gam-2" -> {letter: "Gam", index: 2}; "Bet" -> {letter: "Bet", index: null}. */
function readBayer(bayer) {
  const [letter, index] = bayer.split("-");
  return { letter, index: index === undefined ? null : Number(index) };
}

function superscript(number, s) {
  return String(number)
    .split("")
    .map((digit) => s.superscripts[Number(digit)])
    .join("");
}

const designationCache = new Map();

/**
 * The star's catalog name: short (ring label, like "β Hyi") and long (card
 * title, like "Beta Hydri"). Kept once computed: the sky asks for it often.
 *
 * @param {{id: string, hip: number | null, constellation: string | null, bayer?: string,
 *   flamsteed?: number, hr?: number}} star from stars.json
 * @param {object} texts from i18n
 * @returns {{kind: "bayer" | "flamsteed" | "hr" | "hip", short: string, long: string, keys: string[]} | null}
 *   keys: other ways of writing it, for the search ("bet hyi", "hr 98"...)
 */
export function starDesignation(star, texts) {
  const key = `${texts.lang}:${star.id}`; // letter names change with the language ("Ni" / "Nu")
  const cached = designationCache.get(key);
  if (cached !== undefined) return cached;
  const s = texts.card.star;
  const genitive = star.constellation ? texts.constellationGenitives[star.constellation] : null;
  let result = null;
  if (star.bayer && genitive && s.greek[readBayer(star.bayer).letter]) {
    const { letter, index } = readBayer(star.bayer);
    const [symbol, name] = s.greek[letter];
    const sup = index === null ? "" : superscript(index, s);
    result = {
      kind: "bayer",
      short: `${symbol}${sup} ${star.constellation}`,
      long: `${name}${sup} ${genitive}`,
      keys: [
        `${name} ${genitive}`,
        `${letter} ${star.constellation}`,
        `${symbol} ${star.constellation}`,
        ...(index === null ? [] : [`${name} ${index} ${genitive}`, `${name}${index} ${genitive}`]),
      ],
    };
  } else if (star.flamsteed && genitive) {
    result = {
      kind: "flamsteed",
      short: s.flamsteed(star.flamsteed, star.constellation),
      long: s.flamsteed(star.flamsteed, genitive),
      keys: [],
    };
  } else if (star.hr) {
    result = { kind: "hr", short: s.hr(star.hr), long: s.hr(star.hr), keys: [`hr${star.hr}`] };
  } else if (star.hip) {
    result = { kind: "hip", short: s.hip(star.hip), long: s.hip(star.hip), keys: [`hip${star.hip}`] };
  }
  if (result) {
    // Other catalog numbers the star has also find it
    if (result.kind === "bayer" && star.flamsteed) result.keys.push(s.flamsteed(star.flamsteed, star.constellation));
    if (result.kind !== "hr" && star.hr) result.keys.push(s.hr(star.hr));
    if (result.kind !== "hip" && star.hip) result.keys.push(s.hip(star.hip));
    result.keys = [...new Set([result.long, result.short, ...result.keys])];
  }
  designationCache.set(key, result);
  return result;
}

/** Name next to the selection ring: the proper name, or the short catalog name ("β Hyi"). */
export function starLabel(star, texts) {
  return texts.pick(star.name) ?? starDesignation(star, texts)?.short ?? null;
}

/** Card title and search result: the proper name, or the long catalog name ("Beta Hydri"). */
export function starTitle(star, texts) {
  return texts.pick(star.name) ?? starDesignation(star, texts)?.long ?? texts.card.unnamedStar;
}

/** Two significant digits ("24", "160", "310"), or one decimal under 10 ("4,4"). */
function roundSignificant(value) {
  if (value < 10) return { value: Math.round(value * 10) / 10, digits: 1, step: 1 };
  const step = 10 ** (Math.floor(Math.log10(value)) - 1);
  return { value: Math.round(value / step) * step, digits: 0, step };
}

/** °C for the card: to 500 below 10 000 °C, to 1000 above ("unos 5.500 °C", "unos 26.000 °C"). */
function roundCelsius(kelvin) {
  const celsius = kelvinToCelsius(kelvin);
  const step = celsius < 10000 ? 500 : 1000;
  return Math.round(celsius / step) * step;
}

/**
 * Everything a star's card says about the star itself.
 *
 * @param {object} star from stars.json
 * @param {Date} date the sky's time (for "the light left it around 1870")
 * @param {object} texts from i18n
 * @returns {{
 *   subtitleKind: string | null,
 *   facts: Array<{label: string, value: string}>,
 *   sections: Array<{title: string, text: string}>,
 *   parts: {whatIs?: string, surface?: string, light?: string, lightYears?: string},
 * }} parts: some of the sentences of "Qué es" on their own. subtitleKind: like "Gigante anaranjada", instead of "Estrella"
 */
export function starDetails(star, date, texts) {
  const s = texts.card.star;
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const type = parseSpectralType(star.spect);
  const color = type ? s.colors[type.letter] : null;
  const kindWord = type?.lumClass
    ? typeof s.kinds[type.lumClass] === "function"
      ? s.kinds[type.lumClass](type.letter)
      : s.kinds[type.lumClass]
    : color
      ? s.kinds.V("") // "estrella" when the size is not known
      : null;
  const kindColor = kindWord ? s.kindColor(kindWord, color) : null;

  const facts = [];
  const what = [];
  const parts = {}; // the same sentences by name, for the guided tours
  if (kindColor) what.push((parts.whatIs = s.whatIs(kindColor, type.code)));
  if (type?.lumClass) what.push(s.lives[type.lumClass]);

  const kelvin = temperatureK(star);
  if (kelvin !== null) {
    const celsius = roundCelsius(kelvin);
    facts.push({ label: s.temperature, value: s.celsius(number(celsius)) });
    const difference = celsius - s.sunC;
    const comparison = Math.abs(difference) <= 500 ? s.likeSun : difference < 0 ? s.colderThanSun : s.hotterThanSun;
    what.push((parts.surface = s.surface(number(celsius), comparison, color)));
  }

  const ly = lightYears(star.distPc);
  if (ly !== null) {
    if (ly > MAX_DISTANCE_LY) {
      facts.unshift({ label: texts.card.facts.distance, value: s.farLightYears });
      what.push(s.farLight);
    } else {
      const rounded = roundSignificant(ly);
      facts.unshift({ label: texts.card.facts.distance, value: s.lightYears(number(rounded.value, rounded.digits)) });
      // The year rounded like the distance: "hacia 1870", not "hacia 1866"
      const yearStep = Math.min(rounded.step, 10);
      const year = Math.round((date.getFullYear() - ly) / yearStep) * yearStep;
      what.push((parts.light = s.light(number(rounded.value, rounded.digits), year)));
      parts.lightYears = number(rounded.value, rounded.digits);
    }
  }

  const sections = [];
  if (what.length) sections.push({ title: s.whatTitle, text: what.join(" ") });
  const name = nameText(star, texts);
  if (name) sections.push(name);

  return {
    subtitleKind: kindColor ? kindColor[0].toUpperCase() + kindColor.slice(1) : null,
    facts,
    sections,
    parts,
  };
}

/** "Su nombre": where the catalog name comes from. Stars with a proper name only get it if they have a letter or number. */
function nameText(star, texts) {
  const s = texts.card.star;
  const designation = starDesignation(star, texts);
  if (!designation) return null;
  const named = Boolean(texts.pick(star.name));
  const constellation = star.constellation ? texts.constellations[star.constellation] : null;
  const genitive = star.constellation ? texts.constellationGenitives[star.constellation] : null;
  const of = constellation ? s.of(constellation) : null;
  const parts = [];
  if (designation.kind === "bayer") {
    const { letter, index } = readBayer(star.bayer);
    const [symbol, name] = s.greek[letter];
    const symbolWithIndex = `${symbol}${index === null ? "" : superscript(index, s)}`;
    // "α Carinae (Alfa Carinae)": the symbol with the whole Latin word
    if (named) parts.push(s.catalogName(`${symbolWithIndex} ${genitive}`, designation.long));
    parts.push(s.greekLetter(symbol, name, s.ordinals[Object.keys(s.greek).indexOf(letter)]));
    if (index !== null) parts.push(s.superscript(symbolWithIndex, of));
    parts.push(s.bayer, s.latin(genitive, of));
  } else if (designation.kind === "flamsteed") {
    if (named) parts.push(s.catalogName(designation.long, designation.long));
    const text = s.flamsteedText(star.flamsteed);
    parts.push(named ? text : `${s.noProperName} ${text}`, s.latin(genitive, of));
  } else if (named) {
    // A proper name and only catalog numbers: nothing to explain
    return null;
  } else if (designation.kind === "hr") {
    parts.push(s.hrText(star.hr));
  } else {
    parts.push(s.hipText(star.hip));
  }
  return { title: named ? s.catalogNameTitle : s.nameTitle, text: parts.join(" ") };
}
