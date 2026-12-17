/**
 * The city's sky (step 48): how much artificial light brightens the night
 * sky at a place, and what that leaves to the naked eye.
 *
 * 1. The light: public/data/lightpollution.png, made by
 *    scripts/data/build_lightpollution.py from the New World Atlas of Artificial
 *    Night Sky Brightness (Falchi et al. 2016, CC BY-NC 4.0). One byte per
 *    0.1° block (from 85° N to 60° S): 0 if the artificial light is under
 *    1 % of the natural sky, else 1 + 25 · (log10(artificial / natural) + 2).
 * 2. The sky's brightness straight up, in mag/arcsec² (the higher, the
 *    darker): the natural sky (22.0) plus the artificial light.
 * 3. The faintest star seen straight up (naked-eye limiting magnitude),
 *    with the linear fits of Crumey (2014), MNRAS 442, 2600, for a typical
 *    observer (field factor F = 2).
 *
 * Only numbers here: drawing is in src/render/sky.js.
 */

/** The natural night sky at the zenith, mag/arcsec² (no Moon, no lights). */
export const NATURAL_SKY_MAG = 22.0;

// Must match scripts/data/build_lightpollution.py
const LOG_MIN = -2;
const PER_DECADE = 25;
const MAP_WEST_DEG = -180;
const MAP_NORTH_DEG = 85.0541668645001;
// 12 of the atlas's 30″ pixels per block (0.00833333° each: about 0.1°)
const MAP_STEP_DEG = 0.00833333 * 12;

/** Crumey's typical overall field factor ("notional value", section 3.1). */
export const TYPICAL_FIELD_FACTOR = 2;

/**
 * @typedef {object} LightMap
 * @property {number} width
 * @property {number} height
 * @property {Float32Array} ratio artificial light / natural sky, row by row from the north
 */

/**
 * Turns the decoded picture (RGBA bytes, as a canvas gives them; gray, so
 * red is enough) into the ratio of artificial to natural light.
 *
 * @param {{width: number, height: number, data: Uint8ClampedArray | Uint8Array}} image
 * @returns {LightMap}
 */
export function lightMapFromPixels({ width, height, data }) {
  const ratio = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const byte = data[i * 4];
    ratio[i] = byte === 0 ? 0 : 10 ** ((byte - 1) / PER_DECADE + LOG_MIN);
  }
  return { width, height, ratio };
}

/**
 * Artificial light at a place, as a fraction of the natural sky, mixing
 * the 4 nearest blocks (bilinear). Outside the atlas (north of 85° or
 * south of 60°) there are no lights to speak of: 0.
 *
 * @param {LightMap} map
 * @param {number} latDeg
 * @param {number} lonDeg
 */
export function artificialRatioAt(map, latDeg, lonDeg) {
  const { width, height, ratio } = map;
  const fy = (MAP_NORTH_DEG - latDeg) / MAP_STEP_DEG - 0.5;
  if (fy < -0.5 || fy > height - 0.5) return 0;
  const fx = ((((lonDeg - MAP_WEST_DEG) % 360) + 360) % 360) / MAP_STEP_DEG - 0.5;
  const y0 = Math.max(0, Math.min(height - 1, Math.floor(fy)));
  const y1 = Math.min(height - 1, y0 + 1);
  const ty = Math.min(1, Math.max(0, fy - y0));
  const x0 = ((Math.floor(fx) % width) + width) % width;
  const x1 = (x0 + 1) % width;
  const tx = fx - Math.floor(fx);
  const at = (x, y) => ratio[y * width + x];
  const top = at(x0, y0) * (1 - tx) + at(x1, y0) * tx;
  const bottom = at(x0, y1) * (1 - tx) + at(x1, y1) * tx;
  return top * (1 - ty) + bottom * ty;
}

/**
 * The sky's brightness straight up, mag/arcsec²: the natural sky plus the
 * artificial light (brightnesses add; magnitudes are logarithms).
 *
 * @param {number} artificialRatio artificial / natural
 */
export function zenithSkyMag(artificialRatio) {
  return NATURAL_SKY_MAG - 2.5 * Math.log10(1 + Math.max(0, artificialRatio));
}

/**
 * The faintest star a typical observer sees straight up, with a sky this
 * bright. Crumey (2014) gives three straight lines, each valid over a range
 * (eq. 90: 18 to 20 mag/arcsec²; eq. 91: 19.5 to 22; eq. 55: 21 to 25). They
 * are used where each is valid and switch where two lines cross (19.82 and
 * 21.51), so the result has no jumps. Brighter than 18 (the centre of a big
 * city) Crumey gives nothing: the line of eq. 90 is extended, and
 * `extrapolated` says so. Darker than 25 does not happen on Earth.
 *
 * @param {number} skyMag mag/arcsec²
 * @param {number} [fieldFactor]
 * @returns {{limitMag: number, extrapolated: boolean}}
 */
export function nakedEyeLimit(skyMag, fieldFactor = TYPICAL_FIELD_FACTOR) {
  const mu = Math.min(25, skyMag);
  const observer = 2.5 * Math.log10(fieldFactor);
  let limitMag;
  if (mu < 19.82) limitMag = 0.27 * mu + 0.8; // eq. 90
  else if (mu < 21.51) limitMag = 0.383 * mu - 1.44; // eq. 91
  else limitMag = 0.426 * mu - 2.365; // eq. 55
  return { limitMag: limitMag - observer, extrapolated: mu < 18 };
}

/**
 * Bortle class (1 to 9) for a sky this bright, from the table in Wikipedia
 * ("Bortle scale", oldid 1391377361), whose sky brightness column comes
 * from the Dark Skies Awareness nomogram. Class 4.5 (transition) is counted
 * as 4 and 9 has no brightness of its own there, so this gives 1 to 8.
 *
 * @param {number} skyMag mag/arcsec²
 */
export function bortleClass(skyMag) {
  const lowerEdges = [21.76, 21.6, 21.3, 20.3, 19.25, 18.5, 18.0];
  const index = lowerEdges.findIndex((edge) => skyMag >= edge);
  return index === -1 ? 8 : index + 1;
}

/**
 * Relative air mass (how much air the light crosses, 1 straight up), with
 * the formula of Kasten and Young (1989), Applied Optics 28, 4735, as
 * Wikipedia gives it ("Air mass (astronomy)", oldid 1300998657), written
 * with the altitude (z = 90° − alt); about 38 at the horizon.
 *
 * @param {number} altDeg
 */
export function airMass(altDeg) {
  const alt = Math.max(0, altDeg);
  return 1 / (Math.sin((alt * Math.PI) / 180) + 0.50572 * (alt + 6.07995) ** -1.6364);
}

/**
 * Magnitudes lost per air mass (the visual extinction coefficient kV).
 * Schaefer (1991), "Glare and celestial visibility", PASP 103, 645, takes
 * about 0.3 for a typical site (the sentence was found through a search;
 * the scanned paper was opened, but that page was not read). A city's haze
 * can make it larger: this stays on the generous side.
 */
export const CITY_EXTINCTION = 0.3;

/**
 * The faintest star seen at this altitude: the limit straight up minus what
 * the extra air dims it, k · (X − 1). Near the horizon a city's sky is also
 * brighter than straight up; that is left out (the atlas only gives the
 * zenith), so this is generous low down. The limit straight up already
 * includes one air mass, hence X − 1.
 *
 * @param {number} zenithLimitMag
 * @param {number} altDeg
 */
export function limitAt(zenithLimitMag, altDeg) {
  return zenithLimitMag - CITY_EXTINCTION * (airMass(altDeg) - 1);
}

/**
 * Everything about the city's sky at a place.
 *
 * @param {LightMap} map
 * @param {{latDeg: number, lonDeg: number}} place
 */
export function citySky(map, place) {
  const ratio = artificialRatioAt(map, place.latDeg, place.lonDeg);
  const skyMag = zenithSkyMag(ratio);
  const { limitMag, extrapolated } = nakedEyeLimit(skyMag);
  return { ratio, skyMag, limitMag, extrapolated, bortle: bortleClass(skyMag) };
}

