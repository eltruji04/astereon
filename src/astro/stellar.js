/**
 * What a star is: its spectral type, surface temperature and
 * distance, from the catalog (stars.json, made from HYG). Only numbers
 * here; the words are in src/ui/card/starText.js and src/i18n.
 */

/** Light years in one parsec (IAU: 1 pc = 648 000/π au, 1 ly = 63 241.077 au). */
export const LY_PER_PC = 3.26156;

/**
 * Mean dwarf sequence of E. Mamajek, "A Modern Mean Dwarf Stellar Color and
 * Effective Temperature Sequence" (Pecaut & Mamajek 2013, ApJS 208, 9),
 * version 2022.04.16:
 * https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt
 * Spectral type, effective temperature (K) and B−V, from O3 V to F0 V.
 *
 * Used for the hot stars (O, B and A): their B−V barely changes with
 * temperature and dust makes it redder, so their spectral type says more.
 * Giants and supergiants of the same type are a little cooler; with the
 * card's rounding (to 500 or 1000 °C) that does not show much.
 */
const HOT_SEQUENCE = [
  ["O3", 44900, -0.33],
  ["O4", 42900, -0.326],
  ["O5", 41400, -0.323],
  ["O5.5", 40500, -0.322],
  ["O6", 39500, -0.321],
  ["O6.5", 38300, -0.319],
  ["O7", 37100, -0.318],
  ["O7.5", 36100, -0.317],
  ["O8", 35100, -0.315],
  ["O8.5", 34300, -0.314],
  ["O9", 33300, -0.312],
  ["O9.5", 31900, -0.307],
  ["B0", 31400, -0.301],
  ["B0.5", 29000, -0.289],
  ["B1", 26000, -0.278],
  ["B1.5", 24500, -0.252],
  ["B2", 20600, -0.215],
  ["B2.5", 18500, -0.198],
  ["B3", 17000, -0.178],
  ["B4", 16400, -0.165],
  ["B5", 15700, -0.156],
  ["B6", 14500, -0.14],
  ["B7", 14000, -0.128],
  ["B8", 12300, -0.109],
  ["B9", 10700, -0.07],
  ["B9.5", 10400, -0.05],
  ["A0", 9700, 0],
  ["A1", 9300, 0.035],
  ["A2", 8800, 0.07],
  ["A3", 8600, 0.1],
  ["A4", 8250, 0.14],
  ["A5", 8100, 0.16],
  ["A6", 7910, 0.185],
  ["A7", 7760, 0.21],
  ["A8", 7590, 0.25],
  ["A9", 7400, 0.27],
  ["F0", 7220, 0.295],
].map(([type, teffK, bv]) => ({ index: typeIndex(type[0], Number(type.slice(1))), teffK, bv }));

/** B−V of F0 V: redder than this, the temperature comes from the color. */
const F0_BV = 0.295;

/** O0 = 0, B0 = 10, A0 = 20, F0 = 30...: one number for a spectral type, to interpolate. */
function typeIndex(letter, subclass) {
  return "OBAFGKM".indexOf(letter) * 10 + subclass;
}

/**
 * Reads a spectral type as the catalog writes it ("G2IV", "B0.5III",
 * "K0III-IV...", "F7:Ib-IIv SB", "A0p Si"). The luminosity class says
 * how big the star is: V main sequence (like the Sun), IV subgiant,
 * III giant, II bright giant, I supergiant (Ia, Iab and Ib together).
 * Only the first one is kept ("III-IV" -> III).
 *
 * @param {string | undefined} spect
 * @returns {{letter: string, subclass: number | null, lumClass: "I" | "II" | "III" | "IV" | "V" | null,
 *   code: string} | null} code: what the card shows, like "G2 IV"; null if it cannot be read
 *   (carbon and Wolf-Rayet stars, or no type)
 */
export function parseSpectralType(spect) {
  const match = /^([OBAFGKM])(\d+(?:\.\d+)?)?(?:\/[OBAFGKM]?\d+(?:\.\d+)?)?[\s:(]*(Ia0|Iab|Ia|Ib|III|II|IV|V|I)?/.exec(
    spect ?? "",
  );
  if (!match) return null;
  const [, letter, subclassText, lumText] = match;
  const subclass = subclassText === undefined ? null : Number(subclassText);
  const lumClass =
    lumText === undefined ? null : lumText.startsWith("I") && !["II", "III", "IV"].includes(lumText) ? "I" : lumText;
  const code = `${letter}${subclassText ?? ""}${lumText ? ` ${lumText}` : ""}`;
  return { letter, subclass, lumClass, code };
}

/** Linear interpolation in HOT_SEQUENCE, by a key ("index" or "bv"). */
function interpolate(key, value) {
  const first = HOT_SEQUENCE[0];
  if (value <= first[key]) return first.teffK;
  for (let i = 1; i < HOT_SEQUENCE.length; i++) {
    const a = HOT_SEQUENCE[i - 1];
    const b = HOT_SEQUENCE[i];
    if (value <= b[key]) return a.teffK + ((b.teffK - a.teffK) * (value - a[key])) / (b[key] - a[key]);
  }
  return null;
}

/**
 * Whether the temperature comes from the spectral type: O, B and A stars
 * with a subclass, and F0 (the last row of the table).
 *
 * @param {ReturnType<typeof parseSpectralType>} type
 */
export function usesTypeTable(type) {
  return Boolean(type && type.subclass !== null && typeIndex(type.letter, type.subclass) <= typeIndex("F", 0));
}

/**
 * Surface (effective) temperature in kelvin, or null if the catalog has
 * neither a usable spectral type nor a color.
 *
 * - O, B and A stars with a subclass ("B2", "A0"), and F0: from Mamajek's table.
 * - Other stars bluer than F0 (an A star without subclass, like "Am"):
 *   from B−V, in the same table.
 * - From F0 on (F, G, K and M, B−V ≥ 0.295): from B−V with the formula of
 *   Ballesteros (2012, EPL 97, 34008), which treats the star as a black
 *   body: T = 4600 K × (1/(0.92 B−V + 1.7) + 1/(0.92 B−V + 0.62)).
 *
 * Checked against Gaia DR3 in tests/data/starFacts.test.js.
 *
 * @param {{spect?: string, colorIndex: number | null}} star
 */
export function temperatureK(star) {
  const type = parseSpectralType(star.spect);
  if (usesTypeTable(type)) return interpolate("index", typeIndex(type.letter, type.subclass));
  const bv = star.colorIndex;
  if (bv === null || bv === undefined) return null;
  if (bv < F0_BV) return interpolate("bv", bv);
  return 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
}

/** Kelvin to degrees Celsius. */
export function kelvinToCelsius(kelvin) {
  return kelvin - 273.15;
}

/** Distance in light years, or null without a parallax. */
export function lightYears(distPc) {
  return distPc === undefined || distPc === null ? null : distPc * LY_PER_PC;
}
