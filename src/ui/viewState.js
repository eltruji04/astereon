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

import { RAD_TO_DEG, normalizeDeg } from "../astro/angles.js";
import { altitudeForHorizonAt, screenScale } from "../render/projection.js";

/**
 * Starting view, like the mockup: facing east-southeast (NE to S on screen),
 * 100° wide, with the horizon at 82% of the screen height.
 */
export const INITIAL_VIEW = { azDeg: 112.5, fovDeg: 100, horizonAt: 0.82 };

/** Zoom limits: 5° shows close pairs of stars; 150° almost half the sky. */
export const MIN_FOV_DEG = 5;
export const MAX_FOV_DEG = 150;

/** Altitude limits: a bit below the horizon (to see the landscape) up to the zenith. */
export const MIN_ALT_DEG = -30;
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
  const highestFree = (size.height - coveredBottomPx - HORIZON_MARGIN_PX) / size.height;
  const horizonAt = coveredBottomPx > 0 ? Math.min(INITIAL_VIEW.horizonAt, highestFree) : INITIAL_VIEW.horizonAt;
  return {
    azDeg: INITIAL_VIEW.azDeg,
    altDeg: altitudeForHorizonAt(size, INITIAL_VIEW.fovDeg, horizonAt),
    fovDeg: INITIAL_VIEW.fovDeg,
  };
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
