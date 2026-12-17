/**
 * Whether the steps on how to move around the sky were shown already
 * (gestureCoach.js), and whether to show them now. Kept in localStorage.
 */

/** The localStorage key: "done" once it was shown. */
export const COACH_STORAGE_KEY = "astereon.coach.v1";

export const COACH_STEPS = ["drag", "pinch", "tap"];

/** True once the steps were shown (or storage is blocked: better never than every time). */
export function coachDone(storage = globalThis.localStorage) {
  try {
    return storage.getItem(COACH_STORAGE_KEY) === "done";
  } catch {
    return true;
  }
}

export function markCoachDone(storage = globalThis.localStorage) {
  try {
    storage.setItem(COACH_STORAGE_KEY, "done");
  } catch {
    // Storage full or blocked: coachDone() says true anyway
  }
}

/**
 * Whether to show the steps now.
 *
 * @param {{done: boolean, moved: boolean, busy: boolean}} state done: shown before;
 *   moved: the user already dragged or zoomed the sky; busy: something else is open
 */
export function shouldCoach({ done, moved, busy }) {
  return !done && !moved && !busy;
}
