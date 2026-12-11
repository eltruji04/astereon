/**
 * Satellites on the sky (step 27): the ISS, Tiangong and Hubble.
 * Positions come from src/astro/satellites.js.
 *
 * Style "B" chosen in step 27: a small drawing of a satellite (a body and
 * two solar panels), turned the way it is moving, with its name. The other
 * options were a dot with a trail (A) and the whole pass with the time
 * every minute (C).
 *
 * A satellite only shines with reflected sunlight: in the Earth's shadow
 * it is drawn as an empty outline, dimmer (it is there, but it cannot be seen).
 */

import { MAX_ELEMENTS_AGE_DAYS, elementsAgeDays, satellitePosition } from "../astro/satellites.js";

/** How bright a satellite counts as when choosing what was tapped (see picking.js). */
export const TAP_MAG = 1;

/** Half the width of the icon, in CSS px (the solar panels' tips). */
export const ICON_RADIUS = 11;

/** Seconds ahead used to find which way a satellite is moving on screen. */
const DIRECTION_STEP_S = 5;

/**
 * Where each satellite is and whether it can be drawn.
 *
 * @param {Array<{id: string, record: object}>} satellites
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number}} observer
 * @returns {Array<{id: string, position: object, ahead: object}>} only those
 *   with usable elements (not older than MAX_ELEMENTS_AGE_DAYS)
 */
export function satellitesAt(satellites, date, observer) {
  const result = [];
  for (const { id, record } of satellites) {
    if (Math.abs(elementsAgeDays(record, date)) > MAX_ELEMENTS_AGE_DAYS) continue;
    const position = satellitePosition(record, date, observer, { shadow: true });
    const ahead = satellitePosition(record, new Date(date.getTime() + DIRECTION_STEP_S * 1000), observer);
    if (position && ahead) result.push({ id, position, ahead });
  }
  return result;
}

/**
 * Draws the satellites and returns where each one is, for taps.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {ReturnType<typeof satellitesAt>} satellites
 * @param {object} style style.satellites from theme.js
 * @param {Record<string, string>} names short names from i18n ("ISS")
 * @param {object} options
 * @param {string | null} [options.selectedId] its name goes in the selection instead
 * @param {boolean} [options.showNames]
 * @param {boolean} [options.belowHorizon] also draw them below the horizon (landscape hidden)
 * @param {(altDeg: number, azDeg: number) => boolean} options.isHidden behind the landscape
 * @returns {Array<{kind: "satellite", id: string, x: number, y: number, radius: number, mag: number,
 *   name: string}>}
 */
export function drawSatellites(ctx, size, frame, satellites, style, names, options) {
  const { selectedId = null, showNames = true, belowHorizon = false, isHidden } = options;
  const hits = [];
  ctx.save();
  for (const { id, position, ahead } of satellites) {
    if (position.altDeg < 0 && !belowHorizon) continue;
    if (isHidden(position.altDeg, position.azDeg)) continue;
    const point = frame.toScreen(position.altDeg, position.azDeg);
    const next = frame.toScreen(ahead.altDeg, ahead.azDeg);
    if (!point || !next) continue;
    const reach = ICON_RADIUS + 40;
    if (point.x < -reach || point.y < -reach || point.x > size.width + reach || point.y > size.height + reach) {
      continue;
    }
    const lit = position.shadow < 0.5;
    drawIcon(ctx, point, Math.atan2(next.y - point.y, next.x - point.x), lit ? style.color : style.shadowColor, lit);

    if (showNames && id !== selectedId) {
      ctx.font = style.label.font;
      ctx.fillStyle = lit ? style.label.color : style.shadowColor;
      ctx.textBaseline = "middle";
      ctx.fillText(names[id], point.x + ICON_RADIUS + style.label.gap, point.y - 6);
    }
    hits.push({ kind: "satellite", id, x: point.x, y: point.y, radius: ICON_RADIUS, mag: TAP_MAG, name: names[id] });
  }
  ctx.restore();
  return hits;
}

/**
 * The satellite drawing: a small body with a solar panel on each side,
 * the panels across the direction of motion (like the ISS's long truss).
 *
 * @param {number} angle direction of motion on screen, in radians
 * @param {boolean} lit filled body in sunlight; only outlines in the shadow
 */
export function drawIcon(ctx, point, angle, color, lit) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.2;
  if (lit) ctx.fillRect(-2.5, -3.5, 5, 7);
  else ctx.strokeRect(-2.5, -3.5, 5, 7);
  ctx.strokeRect(-ICON_RADIUS, -2.5, 6.5, 5);
  ctx.strokeRect(ICON_RADIUS - 6.5, -2.5, 6.5, 5);
  ctx.beginPath();
  ctx.moveTo(-ICON_RADIUS + 6.5, 0);
  ctx.lineTo(-2.5, 0);
  ctx.moveTo(2.5, 0);
  ctx.lineTo(ICON_RADIUS - 6.5, 0);
  ctx.stroke();
  ctx.restore();
}
