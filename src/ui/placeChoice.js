/**
 * Where the sky is computed from (step 35): Montevideo (the FING, as
 * always) or "Mi ubicación", from the phone's GPS. Chosen with two buttons
 * in a "Lugar" row of the layers panel (design chosen by Santiago), and
 * remembered between visits like the layers (see layers.js).
 *
 * Decided by Santiago:
 * - The GPS is asked only when "Mi ubicación" is tapped (or "Actualizar").
 *   When the app opens with "Mi ubicación" it uses the place kept last
 *   time, and asks the GPS again only if the browser already has the
 *   permission (no prompt when opening the app).
 * - The place is kept rounded to 0.01° (about 1 km): see roundCoordDeg().
 * - With "Mi ubicación" times are shown in the phone's time zone.
 * - Farther than MONTEVIDEO_RADIUS_KM from the FING the rambla is not
 *   drawn: a flat ground instead (see hasLandscape()).
 */

import { FING, MAX_ABS_LAT_DEG, MONTEVIDEO_RADIUS_KM, distanceKm, roundCoordDeg } from "../astro/location.js";

export const PLACE_STORAGE_KEY = "astereon.place.v1";

/** The default place: the FING, in Montevideo's time zone. */
export const MONTEVIDEO = { id: "montevideo", ...FING };

/** The phone's time zone, like "Europe/Madrid"; UTC if the browser does not say. */
export function deviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/**
 * The place to compute the sky from, as the calculations want it.
 *
 * @param {{mode: "montevideo"} | {mode: "gps", latDeg: number, lonDeg: number}} choice
 * @param {string} [timeZone] the phone's time zone, for "Mi ubicación"
 * @returns {{id: "montevideo" | "gps", latDeg: number, lonDeg: number, heightM: number, timeZone: string}}
 */
export function placeLocation(choice, timeZone = deviceTimeZone()) {
  if (choice?.mode !== "gps") return MONTEVIDEO;
  // The GPS height is often missing and does not change the sky: sea level
  return { id: "gps", latDeg: choice.latDeg, lonDeg: choice.lonDeg, heightM: 0, timeZone };
}

/** Whether the rambla belongs on the horizon here: in Montevideo, yes; elsewhere, a flat ground. */
export function hasLandscape(location) {
  return distanceKm(location, FING) <= MONTEVIDEO_RADIUS_KM;
}

/**
 * "Desde dónde mirás" (step 38): one choice with three buttons instead of
 * two pairs (the landscape and the place, which looked alike). Parque Rodó
 * and Pocitos are Montevideo with that landscape; "Mi ubicación" is the GPS,
 * and inside Montevideo it keeps the landscape chosen last.
 */
export const WHERE_IDS = ["fing", "pocitos", "gps"];

/**
 * Which of the three buttons is lit.
 *
 * @param {{id?: string}} location the place the sky is computed from now
 * @param {"fing" | "pocitos"} landscapeId the landscape chosen last
 * @returns {"fing" | "pocitos" | "gps"}
 */
export const chosenWhere = (location, landscapeId) => (location.id === "gps" ? "gps" : landscapeId);

/**
 * The line under the three buttons: where that is, what the GPS is doing,
 * or the coordinates (with an "Actualizar" button next to them).
 *
 * @param {object} texts from i18n
 * @param {{location: object, status: null | string, landscapeId: "fing" | "pocitos"}} state
 *   status: "searching", an error reason (texts.layers.place.errors) or null
 * @returns {{text: string, error: boolean, refresh: boolean}}
 */
export function whereLine(texts, { location, status, landscapeId }) {
  const p = texts.layers.place;
  if (status === "searching") return { text: p.searching, error: false, refresh: false };
  if (status) return { text: p.errors[status], error: true, refresh: false };
  if (location.id !== "gps") return { text: p.where[landscapeId], error: false, refresh: false };
  const km = Math.round(distanceKm(location, FING));
  return { text: p.here(texts.place.coords(location.latDeg, location.lonDeg), km), error: false, refresh: true };
}

/** "Montevideo" or "tu ubicación", for texts like "vistos desde …". Tests pass FING, without id. */
export const placeName = (texts, location) => texts.place.names[location.id ?? "montevideo"];

/** For a calendar entry: "Montevideo", or the coordinates (an entry should not say "tu ubicación"). */
export const placeLabel = (texts, location) =>
  location.id === "gps" ? texts.place.coords(location.latDeg, location.lonDeg) : texts.place.names.montevideo;

/** A short key that changes when the place does, for the panels' caches. */
export const placeKey = ({ latDeg, lonDeg, timeZone }) => `${latDeg},${lonDeg},${timeZone}`;

const validCoords = (latDeg, lonDeg) =>
  Number.isFinite(latDeg) && Number.isFinite(lonDeg) && Math.abs(latDeg) <= MAX_ABS_LAT_DEG && Math.abs(lonDeg) <= 180;

/** @returns {{mode: "montevideo"} | {mode: "gps", latDeg: number, lonDeg: number}} Montevideo by default */
export function loadPlaceChoice(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(PLACE_STORAGE_KEY));
    if (saved?.mode === "gps" && validCoords(saved.latDeg, saved.lonDeg)) {
      return { mode: "gps", latDeg: saved.latDeg, lonDeg: saved.lonDeg };
    }
  } catch {
    // Storage blocked or broken: Montevideo
  }
  return { mode: "montevideo" };
}

export function savePlaceChoice(choice, storage = globalThis.localStorage) {
  try {
    storage.setItem(PLACE_STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // Storage full or blocked: the choice just is not remembered
  }
}

/**
 * Asks the GPS where the phone is. Never throws: the answer says what happened.
 *
 * @param {Geolocation | undefined} geolocation navigator.geolocation
 * @returns {Promise<{ok: true, choice: {mode: "gps", latDeg: number, lonDeg: number}}
 *   | {ok: false, reason: "unsupported" | "denied" | "unavailable" | "polar"}>}
 *   denied: the person (or the browser) said no; unavailable: no answer in
 *   time or no signal; polar: farther from the equator than MAX_ABS_LAT_DEG
 */
export function askPosition(geolocation = globalThis.navigator?.geolocation) {
  if (!geolocation) return Promise.resolve({ ok: false, reason: "unsupported" });
  return new Promise((resolve) => {
    geolocation.getCurrentPosition(
      ({ coords }) => {
        const latDeg = roundCoordDeg(coords.latitude);
        const lonDeg = roundCoordDeg(coords.longitude);
        if (Math.abs(latDeg) > MAX_ABS_LAT_DEG) resolve({ ok: false, reason: "polar" });
        else if (!validCoords(latDeg, lonDeg)) resolve({ ok: false, reason: "unavailable" });
        else resolve({ ok: true, choice: { mode: "gps", latDeg, lonDeg } });
      },
      // PERMISSION_DENIED is 1; the others are POSITION_UNAVAILABLE and TIMEOUT
      (error) => resolve({ ok: false, reason: error?.code === 1 ? "denied" : "unavailable" }),
      // A rough position is enough (1 km), and a recent one can be reused
      { enableHighAccuracy: false, timeout: 20_000, maximumAge: 10 * 60_000 },
    );
  });
}

/**
 * Whether the browser already lets the app use the GPS without asking (so
 * it can be refreshed quietly when the app opens).
 */
export async function gpsAlreadyAllowed(permissions = globalThis.navigator?.permissions) {
  try {
    return (await permissions.query({ name: "geolocation" })).state === "granted";
  } catch {
    return false; // no Permissions API (older Safari): do not ask on opening
  }
}
