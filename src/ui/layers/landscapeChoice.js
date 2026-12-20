/**
 * Which landscape is on the horizon: the Rambla del Parque Rodó
 * with the Facultad, or the city seen from the Mirador of the Intendencia.
 * Chosen in "Desde dónde mirás" in the layers panel, and remembered between
 * visits like the layers (see layers.js). A choice that no longer exists
 * (the Rambla de Pocitos, taken out in December 2026) goes back to the
 * Parque Rodó.
 *
 * The sky is still computed at the FING (src/astro/location.js): the
 * Mirador is about 2.5 km away, which moves the stars by less than 0.03°.
 */

export const LANDSCAPE_STORAGE_KEY = "astereon.landscape.v1";

/** The landscapes, in the order the buttons show them; the first is the default. */
export const LANDSCAPE_IDS = ["fing", "mirador"];

/** The data file of each one, in public/data/ (made by scripts/data/build_landscape.py and build_mirador.py). */
export const landscapeFile = (id) => `landscape-${id}.json`;

/** @returns {"fing" | "mirador"} the landscape chosen last time; Parque Rodó by default */
export function loadLandscapeChoice(storage = globalThis.localStorage) {
  try {
    const saved = storage.getItem(LANDSCAPE_STORAGE_KEY);
    return LANDSCAPE_IDS.includes(saved) ? saved : LANDSCAPE_IDS[0];
  } catch {
    return LANDSCAPE_IDS[0]; // storage blocked
  }
}

export function saveLandscapeChoice(id, storage = globalThis.localStorage) {
  try {
    storage.setItem(LANDSCAPE_STORAGE_KEY, id);
  } catch {
    // Storage full or blocked: the choice just is not remembered
  }
}
