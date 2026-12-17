/**
 * Red night mode (step 19): on or off, remembered between visits like the
 * layers (see layers.js), and applied to the page.
 *
 * The sky drawing switches to NIGHT_SKY_STYLE (src/render/theme.js); the
 * panels and buttons switch through CSS: <html data-night> changes the
 * color variables in src/styles/main.css.
 */

export const NIGHT_STORAGE_KEY = "astereon.night.v1";

/** Browser bar color on phones, in each mode. */
const THEME_COLORS = { day: "#0B0E1A", night: "#000000" };

/** @returns {boolean} whether night mode was on last time; off by default */
export function loadNightMode(storage = globalThis.localStorage) {
  try {
    return storage.getItem(NIGHT_STORAGE_KEY) === "on";
  } catch {
    return false; // storage blocked: start with it off
  }
}

export function saveNightMode(on, storage = globalThis.localStorage) {
  try {
    storage.setItem(NIGHT_STORAGE_KEY, on ? "on" : "off");
  } catch {
    // Storage full or blocked: the choice just is not remembered
  }
}

/** Switches the page's colors (and the phone's browser bar) to night mode or back. */
export function applyNightMode(on, doc = document) {
  doc.documentElement.toggleAttribute("data-night", on);
  doc.querySelector('meta[name="theme-color"]')?.setAttribute("content", on ? THEME_COLORS.night : THEME_COLORS.day);
}
