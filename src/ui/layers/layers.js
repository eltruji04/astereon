/**
 * Which layers are shown (step 18), and remembering them between visits.
 *
 * The choice is saved in the browser's localStorage: a small storage space
 * each site has on the device. Nothing leaves the phone.
 */

import { ALL_LAYERS } from "../../render/sky.js";

/** The localStorage key. The "v1" allows changing the format later. */
export const STORAGE_KEY = "astereon.layers.v1";

/** The layers, in the order the panel lists them. */
export const LAYER_IDS = Object.keys(ALL_LAYERS);

/**
 * The groups of buttons in the panel (step 38): what is drawn on the sky,
 * the lines that teach (step 43) and how the view looks (the red night
 * mode joins this last group, but it is a setting of its own: see
 * nightMode.js).
 */
export const LAYER_GROUPS = {
  // Step 47 added the Milky Way, after the stars
  sky: ["names", "planets", "stars", "milkyWay", "constellations", "deepsky", "satellites"],
  learn: ["equator", "ecliptic", "meridian", "altAzGrid"],
  // Step 48 added the city's sky
  view: ["landscape", "skyColor", "city"],
};

/**
 * Layers saved earlier, over the defaults (see ALL_LAYERS). Anything
 * unexpected in storage (an old format, a typo) is ignored.
 *
 * @param {string | null} saved what localStorage returned
 * @returns {{names: boolean, planets: boolean, stars: boolean, milkyWay: boolean, constellations: boolean, deepsky: boolean,
 *   satellites: boolean, equator: boolean, ecliptic: boolean, meridian: boolean, altAzGrid: boolean,
 *   landscape: boolean, skyColor: boolean, city: boolean}}
 *   (`skyColor`, step 36, is the sky's color by the Sun: saved with the layers;
 *   the lines of step 43 and the city's sky of step 48 start hidden, also for
 *   those who saved layers before)
 */
export function parseLayers(saved) {
  const layers = { ...ALL_LAYERS };
  try {
    const data = JSON.parse(saved);
    for (const id of LAYER_IDS) {
      if (typeof data?.[id] === "boolean") layers[id] = data[id];
    }
  } catch {
    // Not valid JSON: keep the defaults
  }
  return layers;
}

/** Reads the saved layers; storage can be missing (private browsing). */
export function loadLayers(storage = globalThis.localStorage) {
  try {
    return parseLayers(storage.getItem(STORAGE_KEY));
  } catch {
    return { ...ALL_LAYERS };
  }
}

export function saveLayers(layers, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(layers));
  } catch {
    // Storage full or blocked: the choice just is not remembered
  }
}

/**
 * The layer that shows each kind of object: stars need the "stars" layer;
 * the Sun, Moon and planets, "planets"; constellations, "constellations";
 * galaxies, clusters and nebulae, "deepsky"; the ISS and other satellites, "satellites".
 *
 * @param {"star" | "body" | "constellation" | "deepsky" | "satellite"} kind
 */
export function layerOf(kind) {
  return {
    star: "stars",
    body: "planets",
    constellation: "constellations",
    deepsky: "deepsky",
    satellite: "satellites",
  }[kind];
}

/**
 * Whether the selected object is still on screen with these layers.
 *
 * @param {{kind: "star" | "body" | "constellation" | "deepsky" | "satellite"} | null} selected
 */
export function isShown(selected, layers) {
  if (!selected) return false;
  return layers[layerOf(selected.kind)];
}
