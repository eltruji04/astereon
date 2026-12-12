/**
 * Satellites on the sky (step 27): the ISS, Tiangong and Hubble.
 * Positions come from src/astro/satellites.js.
 *
 * Style "B" chosen in step 27: a small drawing of a satellite, turned the
 * way it is moving, with its name (the other options were a dot with a
 * trail and the whole pass with the time every minute). After step 36 the
 * one generic drawing became a silhouette of each spacecraft (option "B",
 * filled; the others were thin outlines and a bigger one with a trail).
 *
 * A satellite only shines with reflected sunlight: in the Earth's shadow
 * it is drawn as an empty outline, dimmer (it is there, but it cannot be seen).
 */

import { MAX_ELEMENTS_AGE_DAYS, elementsAgeDays, satellitePosition } from "../astro/satellites.js";

/** How bright a satellite counts as when choosing what was tapped (see picking.js). */
export const TAP_MAG = 1;

/** Half the length of a silhouette's longest side, in CSS px. */
export const ICON_RADIUS = 15;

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
    const angle = Math.atan2(next.y - point.y, next.x - point.x);
    drawIcon(ctx, id, point, angle, lit ? style.color : style.shadowColor, lit, style.cellColor);

    if (showNames && id !== selectedId) {
      ctx.font = style.label.font;
      ctx.fillStyle = lit ? style.label.color : style.shadowColor;
      ctx.textBaseline = "middle";
      ctx.fillText(names[id], point.x + rightReach(id, angle) + style.label.gap, point.y - 6);
    }
    hits.push({ kind: "satellite", id, x: point.x, y: point.y, radius: ICON_RADIUS, mag: TAP_MAG, name: names[id] });
  }
  ctx.restore();
  return hits;
}

/**
 * One silhouette per satellite, seen from below (chosen after step 36,
 * option "B": filled outline). Units: x across the direction of motion,
 * y along it (negative y = ahead). Each shape is scaled so its longest
 * half-extent is ICON_RADIUS. Rectangles are [x0, y0, x1, y1, kind?].
 *
 * Proportions from the real spacecraft (rounded):
 * - ISS: 109 m truss across the motion, 8 solar wings of 35 m × 12 m in four
 *   pairs (two at each end), the modules along the motion and Zvezda's
 *   small wings at the back.
 * - Tiangong: the Tianhe core along the motion, Wentian and Mengtian
 *   across it at the front (a "T"), their large wings at the ends and
 *   Tianhe's small wings at the back.
 * - Hubble: 13 m tube (light shield in front, wider equipment section
 *   behind), the aperture door open and two wings of 7 m × 2.6 m beside it.
 *   Hubble points at what it observes, not along its motion: here the
 *   drawing turns with the motion only to show which way it goes.
 */
export const SHAPES = {
  iss: {
    truss: [[-1, -0.035, 1, 0.035]],
    panels: [
      ...[-0.88, -0.63, 0.63, 0.88].flatMap((xc) => [
        [xc - 0.09, -0.64, xc + 0.09, -0.09],
        [xc - 0.09, 0.09, xc + 0.09, 0.64],
      ]),
      [-0.34, 0.43, -0.08, 0.49],
      [0.08, 0.43, 0.34, 0.49],
    ],
    bodies: [
      [-0.055, -0.5, 0.055, 0.1],
      [-0.05, 0.1, 0.05, 0.58],
      [-0.22, -0.47, 0.22, -0.39],
    ],
    lines: [],
    cells: 5,
  },
  tiangong: {
    truss: [],
    panels: [
      [-0.84, -1, -0.62, -0.39],
      [-0.84, -0.23, -0.62, 0.38],
      [0.62, -1, 0.84, -0.39],
      [0.62, -0.23, 0.84, 0.38],
      [-0.44, 0.42, -0.1, 0.5],
      [0.1, 0.42, 0.44, 0.5],
    ],
    bodies: [
      [-0.62, -0.36, 0.62, -0.26],
      [-0.075, -0.4, 0.075, 0.66],
    ],
    lines: [],
    cells: 5,
  },
  hubble: {
    truss: [],
    panels: [
      [-0.56, -0.42, -0.38, 0.48],
      [0.38, -0.42, 0.56, 0.48],
    ],
    bodies: [
      [-0.2, -0.82, 0.2, 0.14, "round"],
      [-0.25, 0.14, 0.25, 0.86, "round"],
    ],
    lines: [
      [-0.38, 0.03, -0.2, 0.03],
      [0.2, 0.03, 0.38, 0.03],
      [0.2, -0.82, -0.1, -1.05], // the aperture door, open
    ],
    cells: 4,
  },
};

function allRects(shape) {
  return [...shape.truss, ...shape.panels, ...shape.bodies, ...shape.lines];
}

/** Middle of a shape's bounding box and the scale (px per unit) for ICON_RADIUS. */
function layout(shape) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [a, b, c, d] of allRects(shape)) {
    x0 = Math.min(x0, a, c);
    y0 = Math.min(y0, b, d);
    x1 = Math.max(x1, a, c);
    y1 = Math.max(y1, b, d);
  }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, scale: ICON_RADIUS / (Math.max(x1 - x0, y1 - y0) / 2) };
}

/**
 * How far right of its center the turned drawing reaches, in CSS px:
 * the name starts there, so it never covers a solar panel.
 *
 * @param {string} id
 * @param {number} angle direction of motion on screen, in radians
 */
export function rightReach(id, angle) {
  const shape = SHAPES[id];
  if (!shape) return ICON_RADIUS;
  const { cx, cy, scale } = layout(shape);
  const turn = angle + Math.PI / 2;
  let reach = 0;
  for (const [a, b, c, d] of allRects(shape)) {
    for (const [x, y] of [[a, b], [c, b], [a, d], [c, d]]) {
      reach = Math.max(reach, ((x - cx) * Math.cos(turn) - (y - cy) * Math.sin(turn)) * scale);
    }
  }
  return reach;
}

function tracePath(ctx, [a, b, c, d, kind], s) {
  const x = a * s;
  const y = b * s;
  const w = (c - a) * s;
  const h = (d - b) * s;
  ctx.beginPath();
  if (kind === "round" && ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.35);
  else ctx.rect(x, y, w, h);
}

/**
 * The satellite's silhouette, turned the way it is moving.
 * In sunlight the modules are solid and the solar panels half filled, with
 * their cells marked; in the Earth's shadow everything is an empty outline.
 *
 * @param {string} id "iss", "tiangong" or "hubble"
 * @param {number} angle direction of motion on screen, in radians
 * @param {string} color
 * @param {boolean} lit
 * @param {string} cellColor lines between the panels' cells (the sky's dark)
 */
export function drawIcon(ctx, id, point, angle, color, lit, cellColor) {
  const shape = SHAPES[id];
  if (!shape) return;
  const { cx, cy, scale: s } = layout(shape);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.translate(-cx * s, -cy * s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // The truss (ISS) and the booms and door (Hubble)
  ctx.lineWidth = Math.max(1, 0.07 * s);
  ctx.beginPath();
  for (const [a, b, c, d] of shape.truss) {
    ctx.moveTo(a * s, ((b + d) / 2) * s);
    ctx.lineTo(c * s, ((b + d) / 2) * s);
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [a, b, c, d] of shape.lines) {
    ctx.moveTo(a * s, b * s);
    ctx.lineTo(c * s, d * s);
  }
  ctx.stroke();

  // Solar panels
  ctx.lineWidth = lit ? 0.8 : 1;
  for (const panel of shape.panels) {
    tracePath(ctx, panel, s);
    if (lit) {
      ctx.globalAlpha = 0.55;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.stroke();
    const [a, b, c, d] = panel;
    if (!lit || Math.max(c - a, d - b) * s <= 6) continue; // too small for cells
    const long = d - b > c - a;
    ctx.save();
    ctx.strokeStyle = cellColor;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let k = 1; k < shape.cells; k++) {
      if (long) {
        const y = (b + ((d - b) * k) / shape.cells) * s;
        ctx.moveTo(a * s, y);
        ctx.lineTo(c * s, y);
      } else {
        const x = (a + ((c - a) * k) / shape.cells) * s;
        ctx.moveTo(x, b * s);
        ctx.lineTo(x, d * s);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // Modules: solid in sunlight, empty in the shadow
  ctx.lineWidth = 1;
  for (const body of shape.bodies) {
    tracePath(ctx, body, s);
    if (lit) ctx.fill();
    else ctx.stroke();
  }
  ctx.restore();
}
