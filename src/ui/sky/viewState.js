/**
 * Where the observer is looking, and how it changes with drag and zoom.
 * Pure functions: they take a view and return a new one, so they can be
 * tested without a screen.
 *
 * A view is { azDeg, altDeg, fovDeg }:
 * - azDeg: direction we face (0 = north, 90 = east, ...)
 * - altDeg: how high we look (0 = horizon, 90 = straight up)
 * - fovDeg: horizontal field of view (smaller = more zoom)
 */

import { RAD_TO_DEG, normalizeDeg } from "../../astro/angles.js";
import { altitudeForHorizonAt, angleForRadius, screenScale } from "../../render/projection.js";

/**
 * Starting view, like the mockup: facing east-southeast (NE to S on screen),
 * 100° wide, with the horizon at 82% of the screen height.
 */
export const INITIAL_VIEW = { azDeg: 112.5, fovDeg: 100, horizonAt: 0.82 };

/** Zoom limits: 5° shows close pairs of stars; 150° almost half the sky. */
export const MIN_FOV_DEG = 5;
export const MAX_FOV_DEG = 150;

/**
 * Altitude limits: from straight down (the nadir, to look at what is below
 * the horizon) up to straight up (the zenith). Until Santiago asked for it,
 * the view stopped 30° below the horizon.
 */
export const MIN_ALT_DEG = -90;
export const MAX_ALT_DEG = 90;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/** Room left between the horizon and a panel at the bottom, for the cardinal points. */
const HORIZON_MARGIN_PX = 48;

/**
 * The starting view for a screen size. If a panel covers the bottom of the
 * screen (the time control, step 23), the horizon goes up so it stays in
 * sight above it.
 *
 * @param {{width: number, height: number}} size
 * @param {number} [coveredBottomPx] height covered at the bottom, in CSS pixels
 */
export function initialView(size, coveredBottomPx = 0) {
  return {
    azDeg: INITIAL_VIEW.azDeg,
    altDeg: horizonViewAltitude(size, INITIAL_VIEW.fovDeg, coveredBottomPx),
    fovDeg: INITIAL_VIEW.fovDeg,
  };
}

/**
 * The view altitude that puts the horizon where the starting view has it
 * (82% of the height, or higher to clear a panel at the bottom), for any zoom.
 */
export function horizonViewAltitude(size, fovDeg, coveredBottomPx = 0) {
  const highestFree = (size.height - coveredBottomPx - HORIZON_MARGIN_PX) / size.height;
  const horizonAt = coveredBottomPx > 0 ? Math.min(INITIAL_VIEW.horizonAt, highestFree) : INITIAL_VIEW.horizonAt;
  return altitudeForHorizonAt(size, fovDeg, horizonAt);
}

/**
 * Drag: the sky follows the finger, like moving a photo.
 * Dragging right shows what was to the left (azimuth goes down);
 * dragging down shows what was above (altitude goes up).
 *
 * Near the view center, 1 pixel is 1/scale radians of sky, so a star under
 * the finger stays roughly under the finger.
 *
 * @param {{azDeg: number, altDeg: number, fovDeg: number}} view
 * @param {number} dx horizontal finger movement in CSS pixels (right = positive)
 * @param {number} dy vertical finger movement in CSS pixels (down = positive)
 * @param {number} width screen width in CSS pixels
 */
export function dragView(view, dx, dy, width) {
  const degPerPixel = RAD_TO_DEG / screenScale(width, view.fovDeg);
  return {
    ...view,
    azDeg: normalizeDeg(view.azDeg - dx * degPerPixel),
    altDeg: clamp(view.altDeg + dy * degPerPixel, MIN_ALT_DEG, MAX_ALT_DEG),
  };
}

/**
 * Zoom: factor > 1 zooms in (narrower field), factor < 1 zooms out.
 * For a pinch, factor = new distance between fingers / old distance.
 */
export function zoomView(view, factor) {
  return { ...view, fovDeg: clamp(view.fovDeg / factor, MIN_FOV_DEG, MAX_FOV_DEG) };
}

/** How long the view takes to fly to a searched object (step 25), in milliseconds. */
export const FLY_DURATION_MS = 900;

/**
 * Where the view should end up to show an object: facing it, with the
 * zoom as it is. A high object goes to the middle of the screen. A low one
 * would leave half the screen showing the ground, so the view does not go
 * below `lowestAltDeg` (pass horizonViewAltitude() to keep the horizon where
 * the starting view has it): the object then sits between the horizon and
 * the middle.
 *
 * @param {{azDeg: number, altDeg: number, fovDeg: number}} view
 * @param {{altDeg: number, azDeg: number}} target where the object is
 * @param {number} [lowestAltDeg]
 */
export function viewTowards(view, target, lowestAltDeg = MIN_ALT_DEG) {
  return {
    azDeg: normalizeDeg(target.azDeg),
    altDeg: clamp(Math.max(target.altDeg, lowestAltDeg), MIN_ALT_DEG, MAX_ALT_DEG),
    fovDeg: view.fovDeg,
  };
}

/**
 * Like viewTowards, but the object ends up in the middle of the part of the
 * screen that is not covered at the bottom (step 46: above the tour card),
 * instead of the middle of the screen. Along the screen's vertical line
 * through the center, a point `angle` away from the center is
 * 2·tan(angle/2)·scale pixels away (the stereographic projection), so the
 * view looks `angleForRadius(covered / 2 / scale)` lower than the object.
 *
 * @param {{azDeg: number, altDeg: number, fovDeg: number}} view
 * @param {{altDeg: number, azDeg: number}} target
 * @param {{width: number, height: number}} size
 * @param {number} coveredBottomPx
 * @param {number} [lowestAltDeg]
 */
export function viewTowardsUncovered(view, target, size, coveredBottomPx, lowestAltDeg = MIN_ALT_DEG) {
  const scale = screenScale(size.width, view.fovDeg);
  const shiftDeg = angleForRadius(Math.max(0, coveredBottomPx) / 2 / scale);
  return viewTowards(view, { altDeg: target.altDeg - shiftDeg, azDeg: target.azDeg }, lowestAltDeg);
}

/**
 * Smooth start and end: slow, fast in the middle, slow again.
 * @param {number} t from 0 to 1
 */
export function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * The view part of the way from `from` to `to` (t = 0 at the start, 1 at
 * the end). The azimuth turns the short way round: from 350° to 10° it
 * goes through north (20°), not back through south (340°).
 */
export function flyView(from, to, t) {
  const k = easeInOut(Math.min(Math.max(t, 0), 1));
  const turnDeg = ((to.azDeg - from.azDeg + 540) % 360) - 180; // between -180 and 180
  return {
    azDeg: normalizeDeg(from.azDeg + turnDeg * k),
    altDeg: from.altDeg + (to.altDeg - from.altDeg) * k,
    fovDeg: from.fovDeg + (to.fovDeg - from.fovDeg) * k,
  };
}
