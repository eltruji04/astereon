/**
 * Which layers are shown, and remembering them between visits.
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
 * The groups of buttons in the panel: what is drawn on the sky,
 * the lines that teach and how the view looks (the red night
 * mode joins this last group, but it is a setting of its own: see
 * nightMode.js).
 */
export const LAYER_GROUPS = {
  sky: ["names", "planets", "stars", "milkyWay", "constellations", "deepsky", "satellites"],
  learn: ["equator", "ecliptic", "meridian", "altAzGrid"],
  view: ["landscape", "skyColor", "city"],
};

/**
 * The modes: one tap shows a set of layers. "Observar" is what the app
 * shows by default; "Simple" leaves only what a beginner needs; "Aprender"
 * adds the lines that teach (not the grid, which fills the sky). A mode
 * says nothing about the city's sky, the red night mode or the place:
 * they stay as they are.
 */
const OBSERVE = {
  names: true,
  planets: true,
  stars: true,
  milkyWay: true,
  constellations: true,
  deepsky: true,
  satellites: true,
  equator: false,
  ecliptic: false,
  meridian: false,
  altAzGrid: false,
  landscape: true,
  skyColor: true,
};
export const MODES = {
  simple: { ...OBSERVE, milkyWay: false, deepsky: false, satellites: false },
  observe: OBSERVE,
  learn: { ...OBSERVE, equator: true, ecliptic: true, meridian: true },
};
export const MODE_IDS = Object.keys(MODES);

/**
 * The mode these layers match, or null if they were chosen by hand ("Personalizado").
 *
 * @returns {"simple" | "observe" | "learn" | null}
 */
export function modeOf(layers) {
  return MODE_IDS.find((id) => Object.entries(MODES[id]).every(([layer, on]) => layers[layer] === on)) ?? null;
}

/** The layers of a mode, keeping what a mode does not touch (the city's sky). */
export function withMode(layers, id) {
  return { ...layers, ...MODES[id] };
}

/**
 * Layers saved earlier, over the defaults (see ALL_LAYERS). Anything
 * unexpected in storage (an old format, a typo) is ignored.
 *
 * @param {string | null} saved what localStorage returned
 * @returns {{names: boolean, planets: boolean, stars: boolean, milkyWay: boolean, constellations: boolean, deepsky: boolean,
 *   satellites: boolean, equator: boolean, ecliptic: boolean, meridian: boolean, altAzGrid: boolean,
 *   landscape: boolean, skyColor: boolean, city: boolean}}
 *   (`skyColor` is the sky's color by the Sun: saved with the layers;
 *   the teaching lines and the city's sky start hidden, also for
 *   those who saved layers before they existed)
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
    moon: "planets", // Jupiter's moons come with Jupiter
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
