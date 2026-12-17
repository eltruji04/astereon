// The app's language: Spanish or English. The first time it follows the
// language of the phone or computer (Spanish if it is set to Spanish,
// English otherwise); after the person chooses one in the layers panel, that
// choice is kept. Changing it reloads the page, so every panel is drawn again
// in the new language.

import en from "./en.js";
import es from "./es.js";

/** The texts of each language, by code. */
export const LANGUAGES = { es, en };
export const LANGUAGE_IDS = Object.keys(LANGUAGES);

const STORAGE_KEY = "astereon.lang.v1";

/**
 * Which language to show.
 *
 * @param {string | null} saved the language chosen before, if any
 * @param {readonly string[]} preferred the browser's languages, like ["es-UY", "en"]
 * @returns {"es" | "en"}
 */
export function chooseLanguage(saved, preferred) {
  if (LANGUAGE_IDS.includes(saved)) return saved;
  const first = (preferred?.[0] ?? "").toLowerCase();
  return first === "es" || first.startsWith("es-") ? "es" : "en";
}

function savedLanguage() {
  if (typeof window === "undefined") return null; // the tests, outside a browser
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage blocked: follow the browser
  }
}

/** Keeps the chosen language for the next visits. */
export function saveLanguage(lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Storage blocked: after the reload the app follows the browser's language again
  }
}

const browserLanguages =
  typeof navigator === "undefined" ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];

/** The texts in the language chosen for this visit. */
const texts = LANGUAGES[chooseLanguage(savedLanguage(), browserLanguages)];

export default texts;
