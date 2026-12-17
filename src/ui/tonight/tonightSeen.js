/**
 * "Tonight in 30 seconds" (step 32) opens by itself the first time the
 * app is opened each night, as Santiago chose: the phone remembers which
 * night it was last shown for (by that night's sunset).
 */

export const TONIGHT_STORAGE_KEY = "astereon.tonight.v1";

/**
 * The night's mark: its sunset, to the hour. Rounding makes it the same
 * whether the sunset is computed at noon or at 21:00 (the search for it
 * starts at a different moment and can differ by a fraction of a second);
 * two nights' sunsets are about 24 hours apart.
 */
const nightMark = (sunset) => String(Math.round(sunset.getTime() / 3_600_000));

/** True if the summary was not shown yet for the night that starts with this sunset. */
export function isNewNight(sunset, storage = globalThis.localStorage) {
  try {
    return storage.getItem(TONIGHT_STORAGE_KEY) !== nightMark(sunset);
  } catch {
    return true; // storage blocked: show it every time
  }
}

/** Remembers that the summary was shown for this night. */
export function markNightSeen(sunset, storage = globalThis.localStorage) {
  try {
    storage.setItem(TONIGHT_STORAGE_KEY, nightMark(sunset));
  } catch {
    // Storage full or blocked: it will just show again next time
  }
}
