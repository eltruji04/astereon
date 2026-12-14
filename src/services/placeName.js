/**
 * The place's name for the pictures of a special date (step 45): "El cielo
 * de Madrid". Santiago chose to find it automatically (option b).
 *
 * - In Montevideo (the FING, or the GPS less than 20 km from it): "Montevideo",
 *   without asking anyone.
 * - Elsewhere: OpenStreetMap's Nominatim service turns the coordinates
 *   (already rounded to 0.01°, about 1 km, by placeChoice.js) into the name
 *   of the city, town or village, at city level (zoom 10).
 * - Without internet, or if Nominatim does not answer: the coordinates.
 *
 * Nominatim's usage policy (https://operations.osmfoundation.org/policies/nominatim/):
 * at most 1 request per second, an identifying Referer (the browser sends
 * the app's address), the attribution shown ("© OpenStreetMap" in the
 * pictures screen), results cached, and requests only when the user asks for
 * something: here, only when "Crear una imagen" is tapped somewhere new.
 * Each name is kept in localStorage, so a place is asked for only once.
 * If the OpenStreetMap Foundation asked the app to stop, GEOCODER_URL is the
 * only line to change (and a new publication reaches every phone).
 */

import { hasLandscape } from "../ui/placeChoice.js";

export const GEOCODER_URL = "https://nominatim.openstreetmap.org/reverse";
export const PLACE_NAMES_STORAGE_KEY = "astereon.placeNames.v1";
const TIMEOUT_MS = 8000;

/** The request for a place, in Spanish, at city level. */
export function reverseUrl({ latDeg, lonDeg }, lang = "es") {
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: latDeg.toFixed(2),
    lon: lonDeg.toFixed(2),
    zoom: "10",
    "accept-language": lang,
  });
  return `${GEOCODER_URL}?${params}`;
}

/**
 * The name from Nominatim's answer: the city, town or village, or the
 * nearest bigger area when there is none (out at sea, the country).
 *
 * @returns {{name: string, country: string | null} | null}
 */
export function nameFromAnswer(answer) {
  const a = answer?.address ?? {};
  const name = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? a.state ?? a.country ?? answer?.name ?? null;
  if (!name) return null;
  return { name, country: a.country && a.country !== name ? a.country : null };
}

const cacheKey = ({ latDeg, lonDeg }) => `${latDeg.toFixed(2)},${lonDeg.toFixed(2)}`;

function readCache(storage) {
  try {
    return JSON.parse(storage?.getItem(PLACE_NAMES_STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/**
 * @param {{latDeg: number, lonDeg: number}} location where the sky is computed from
 * @param {object} texts from i18n
 * @param {object} [deps] for the tests
 * @returns {Promise<{name: string, country: string | null, source: "montevideo" | "osm" | "coords"}>}
 */
export async function findPlaceName(location, texts, { fetchImpl = globalThis.fetch, storage = globalThis.localStorage } = {}) {
  if (hasLandscape(location)) return { name: texts.place.names.montevideo, country: null, source: "montevideo" };
  const cache = readCache(storage);
  const key = cacheKey(location);
  if (cache[key]) return { ...cache[key], source: "osm" };
  const coords = { name: texts.place.coords(location.latDeg, location.lonDeg), country: null, source: "coords" };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const response = await fetchImpl(reverseUrl(location, texts.lang), { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) return coords;
    const found = nameFromAnswer(await response.json());
    if (!found) return coords;
    try {
      storage?.setItem(PLACE_NAMES_STORAGE_KEY, JSON.stringify({ ...cache, [key]: found }));
    } catch {
      // Storage full or blocked: it will be asked again next time
    }
    return { ...found, source: "osm" };
  } catch {
    return coords;
  }
}
