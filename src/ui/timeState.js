/**
 * The moment the sky shows (step 23): either "now", following the clock,
 * or a moment the user picked to see the sky at another time.
 *
 * Pure functions: they take a state and return a new one, so they can be
 * tested without a screen.
 *
 * A state is { live: boolean, time: Date }:
 * - live: true while following the clock (the sky moves with real time)
 * - time: the moment shown (when live, refreshed from the clock)
 */

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** Following the clock. */
export function liveState(now = new Date()) {
  return { live: true, time: now };
}

/** A moment chosen by the user. */
export function pickTime(time) {
  return { live: false, time: new Date(time) };
}

/** The moment to draw: the clock when live, the chosen moment otherwise. */
export function currentTime(state, now = new Date()) {
  return state.live ? now : state.time;
}

/**
 * Same clock time, `days` days later (or earlier, if negative). Uruguay has
 * no daylight saving time, so a day is always 24 hours.
 */
export function shiftDays(state, days, now = new Date()) {
  return pickTime(+currentTime(state, now) + days * DAY_MS);
}

/** Moves the time by some minutes (the slider's keyboard steps). */
export function shiftMinutes(state, minutes, now = new Date()) {
  return pickTime(+currentTime(state, now) + minutes * MINUTE_MS);
}

/**
 * The time control's bar (step 23) shows 12 hours, 6 on each side of the
 * moment shown, which always stays at its center: dragging the bar moves
 * the hours under it.
 */
export const BAR_SPAN_MS = 12 * 3_600_000;

/**
 * Where a moment falls on the bar, from 0 (left edge) to 1 (right edge);
 * the moment shown is at 0.5. Moments outside the bar give values below 0
 * or above 1.
 *
 * @param {Date} date
 * @param {Date} center the moment shown
 */
export function barPosition(date, center, spanMs = BAR_SPAN_MS) {
  return 0.5 + (date - center) / spanMs;
}

/**
 * The moment shown after dragging the bar `dxPx` pixels: dragging to the
 * left brings later hours to the center, like turning a dial.
 *
 * @param {object} state
 * @param {number} dxPx finger movement (right = positive)
 * @param {number} widthPx bar width
 */
export function dragBar(state, dxPx, widthPx, now = new Date(), spanMs = BAR_SPAN_MS) {
  return pickTime(+currentTime(state, now) - (dxPx / widthPx) * spanMs);
}
