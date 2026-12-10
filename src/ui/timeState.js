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
 * Where a moment falls along the night, from 0 (sunset) to 1 (sunrise),
 * kept inside the night: the slider's position.
 *
 * @param {Date} time
 * @param {{sunset: Date, sunrise: Date}} night
 */
export function nightFraction(time, night) {
  const fraction = (time - night.sunset) / (night.sunrise - night.sunset);
  return Math.min(1, Math.max(0, fraction));
}

/**
 * The moment at a point of the night (the inverse of nightFraction). The
 * very ends are avoided: exactly at sunrise the night would already be
 * over, and the slider would jump to the next one.
 */
export function timeAtFraction(fraction, night) {
  const f = Math.min(0.995, Math.max(0.005, fraction));
  return new Date(+night.sunset + f * (night.sunrise - night.sunset));
}
