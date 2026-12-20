/**
 * The lines that teach. Each one
 * with its own color and its name written along it, plus marks: the
 * celestial poles, the zenith and where the Sun is on the 1st of each
 * month along the ecliptic. The numbers come from src/astro/referenceLines.js.
 *
 * Drawn in two passes, like the constellations: the lines under the stars
 * (drawReferenceLines), the names and marks later (drawReferenceLabels).
 * Both go before the ground and the landscape, which hide what is behind them.
 */

import {
  altAzGrid,
  celestialEquator,
  celestialPoles,
  ecliptic,
  eclipticPoint,
  gridSteps,
  lineContext,
  meridian,
  sunMonthMarks,
} from "../astro/referenceLines.js";

/** The four teaching lines' layers, in the order the layers panel lists them. */
export const REFERENCE_LAYERS = ["equator", "ecliptic", "meridian", "altAzGrid"];

/** Whether any of the four is on. */
export const anyReferenceLine = (layers) => REFERENCE_LAYERS.some((id) => layers[id]);

/**
 * A line on screen: the stretches that can be drawn in one go. It breaks
 * where a point cannot be projected (right behind the viewer) or jumps
 * across the screen.
 *
 * @param {{toScreen: (altDeg: number, azDeg: number) => {x: number, y: number} | null}} frame
 * @param {Array<{altDeg: number, azDeg: number}>} points
 * @param {{width: number, height: number}} size
 * @param {(altDeg: number, azDeg: number) => boolean} [isHidden] behind the ground or the landscape
 * @returns {Array<Array<{x: number, y: number, hidden: boolean}>>}
 */
export function screenRuns(frame, points, size, isHidden = () => false) {
  const runs = [];
  let run = [];
  const longestJump = Math.max(size.width, size.height) * 1.5;
  for (const point of points) {
    const p = frame.toScreen(point.altDeg, point.azDeg);
    const previous = run[run.length - 1];
    if (!p || (previous && Math.hypot(p.x - previous.x, p.y - previous.y) > longestJump)) {
      if (run.length > 1) runs.push(run);
      run = [];
      if (!p) continue;
    }
    run.push({ x: p.x, y: p.y, hidden: isHidden(point.altDeg, point.azDeg) });
  }
  if (run.length > 1) runs.push(run);
  return runs;
}

function stroke(ctx, runs, look) {
  ctx.save();
  ctx.strokeStyle = look.color;
  ctx.lineWidth = look.width;
  ctx.setLineDash(look.dash ?? []);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const run of runs) {
    run.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * First pass: computes the lines that are on and draws them (under the stars).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {object} scene
 * @param {Date} scene.date
 * @param {{latDeg: number, lonDeg: number}} scene.observer
 * @param {{equator: boolean, ecliptic: boolean, meridian: boolean, altAzGrid: boolean}} scene.layers
 * @param {(altDeg: number, azDeg: number) => boolean} scene.isHidden
 * @param {number} scene.fovDeg the view's field of view: the grid gets finer when zooming in
 * @param {object} style SKY_STYLE.referenceLines
 * @returns {object} what the second pass needs
 */
export function drawReferenceLines(ctx, size, frame, { date, observer, layers, isHidden, fovDeg }, style) {
  const runs = {};
  let steps = null;
  if (layers.altAzGrid) {
    steps = gridSteps(fovDeg);
    const grid = altAzGrid(steps);
    const gridRuns = [...grid.circles, ...grid.lines].flatMap((line) => screenRuns(frame, line.points, size));
    stroke(ctx, gridRuns, style.grid);
  }
  if (layers.meridian) runs.meridian = screenRuns(frame, meridian(), size, isHidden);
  if (layers.equator) runs.equator = screenRuns(frame, celestialEquator(date, observer), size, isHidden);
  if (layers.ecliptic) runs.ecliptic = screenRuns(frame, ecliptic(date, observer), size, isHidden);
  for (const [id, lineRuns] of Object.entries(runs)) stroke(ctx, lineRuns, style[id]);
  return { runs, steps, date, observer, layers };
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const insideScreen = (box, size, margin) =>
  box.x > margin && box.y > margin && box.x + box.w < size.width - margin && box.y + box.h < size.height - margin;

/**
 * Where to write a line's name: along the line, turned with it, on a
 * stretch that is on screen, not behind the landscape and not on top of
 * anything already written. Tries the middle of the visible part first,
 * then further out; at each spot, just above the line and then just below.
 *
 * @param {Array<Array<{x: number, y: number, hidden: boolean}>>} runs
 * @param {number} width text width
 * @param {number} height text height
 * @param {Array<{x: number, y: number, w: number, h: number}>} taken
 * @returns {{x: number, y: number, angle: number, box: object} | null}
 */
export function placeAlongLine(runs, width, height, size, taken) {
  // A spot counts only if the line runs on, uncovered, for half the text's
  // width to each side: the whole name stays over the line and in front of
  // the landscape
  const clear = (run, i, step) => {
    let length = 0;
    for (let j = i; j + step >= 0 && j + step < run.length; j += step) {
      if (run[j + step].hidden) return false;
      length += Math.hypot(run[j + step].x - run[j].x, run[j + step].y - run[j].y);
      if (length >= width / 2 + 4) return true;
    }
    return false;
  };
  const candidates = [];
  for (const run of runs) {
    for (let i = 1; i < run.length - 1; i++) {
      if (!run[i].hidden && clear(run, i, -1) && clear(run, i, 1)) {
        candidates.push({ p: run[i], a: run[i - 1], b: run[i + 1] });
      }
    }
  }
  const order = candidates.map((candidate, i) => ({ candidate, i }));
  const middle = (candidates.length - 1) / 2;
  order.sort((u, v) => Math.abs(u.i - middle) - Math.abs(v.i - middle));
  for (const { candidate } of order) {
    let angle = Math.atan2(candidate.b.y - candidate.a.y, candidate.b.x - candidate.a.x);
    // Never upside down
    if (angle > Math.PI / 2) angle -= Math.PI;
    if (angle < -Math.PI / 2) angle += Math.PI;
    const halfW = (Math.abs(Math.cos(angle)) * width + Math.abs(Math.sin(angle)) * height) / 2;
    const halfH = (Math.abs(Math.sin(angle)) * width + Math.abs(Math.cos(angle)) * height) / 2;
    // The text sits just above the line (its middle, `height` / 2 + 3 px
    // away) or, if that place is taken, just below it
    for (const side of [1, -1]) {
      const offset = side * (height / 2 + 3);
      const x = candidate.p.x + Math.sin(angle) * offset;
      const y = candidate.p.y - Math.cos(angle) * offset;
      const box = { x: x - halfW, y: y - halfH, w: 2 * halfW, h: 2 * halfH };
      if (!insideScreen(box, size, 4)) continue;
      if (taken.some((other) => overlaps(box, other))) continue;
      return { x, y, angle, box };
    }
  }
  return null;
}

/**
 * Second pass: names along the lines, the grid's degrees and the marks.
 *
 * @param {object} prepared what drawReferenceLines() returned
 * @param {object} style SKY_STYLE.referenceLines
 * @param {object} texts texts.referenceLines from i18n
 * @param {object} options
 * @param {(altDeg: number, azDeg: number) => boolean} options.isHidden
 * @param {{azDeg: number}} options.view where we look
 * @param {Array<{x: number, y: number, w: number, h: number}>} [options.taken] boxes already used
 */
export function drawReferenceLabels(ctx, size, frame, prepared, style, texts, { isHidden, view, taken = [] }) {
  const used = [...taken];
  const { runs, layers, date, observer } = prepared;
  ctx.save();

  // Marks first: they have a fixed place
  const mark = (point, text, look, kind) => {
    if (isHidden(point.altDeg, point.azDeg)) return;
    const p = frame.toScreen(point.altDeg, point.azDeg);
    if (!p || p.x < 8 || p.y < 8 || p.x > size.width - 8 || p.y > size.height - 8) return;
    ctx.strokeStyle = look.label;
    ctx.fillStyle = look.label;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([]);
    ctx.beginPath();
    if (kind === "cross") {
      ctx.moveTo(p.x - 6, p.y);
      ctx.lineTo(p.x + 6, p.y);
      ctx.moveTo(p.x, p.y - 6);
      ctx.lineTo(p.x, p.y + 6);
    } else {
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.font = style.markFont;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, p.x + 10, p.y);
    used.push({ x: p.x - 7, y: p.y - 8, w: 17 + ctx.measureText(text).width, h: 16 });
  };
  if (layers.equator) {
    const poles = celestialPoles(observer);
    mark(poles.south, texts.southPole, style.equator, "cross");
    mark(poles.north, texts.northPole, style.equator, "cross");
  }
  if (layers.meridian || layers.altAzGrid) mark({ altDeg: 90, azDeg: 0 }, texts.zenith, style.meridian, "dot");

  // Where the Sun is on the 1st of each month
  if (layers.ecliptic) {
    const context = lineContext(date, observer);
    ctx.font = style.markFont;
    ctx.fillStyle = style.ecliptic.label;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const { month, lonDeg } of sunMonthMarks(date.getUTCFullYear())) {
      const point = eclipticPoint(lonDeg, context);
      if (isHidden(point.altDeg, point.azDeg)) continue;
      const p = frame.toScreen(point.altDeg, point.azDeg);
      if (!p || p.x < 12 || p.y < 12 || p.x > size.width - 12 || p.y > size.height - 12) continue;
      const text = texts.month(month);
      const width = ctx.measureText(text).width;
      ctx.beginPath();
      ctx.arc(p.x, p.y, style.monthDotRadius, 0, Math.PI * 2);
      ctx.fill();
      used.push({ x: p.x - 4, y: p.y - 4, w: 8, h: 8 });
      // The month under its dot, or above it if a name is already there
      // (a planet on the ecliptic); with no room, only the dot
      const box = [12, -12]
        .map((dy) => ({ x: p.x - width / 2, y: p.y + dy - 7, w: width, h: 14 }))
        .find((candidate) => !used.some((other) => overlaps(candidate, other)));
      if (!box) continue;
      ctx.fillText(text, p.x, box.y + 7);
      used.push(box);
    }
  }

  // The grid's degrees: altitudes up the azimuth line nearest the middle,
  // azimuths like a ruler just above the horizon or the buildings (the
  // cardinal points are already written there)
  if (layers.altAzGrid && prepared.steps) {
    const { altStepDeg, azStepDeg } = prepared.steps;
    ctx.font = style.gridFont;
    ctx.fillStyle = style.grid.label;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const middleAz = (Math.round(view.azDeg / azStepDeg) * azStepDeg) % 360;
    for (let altDeg = altStepDeg; altDeg < 90; altDeg += altStepDeg) {
      if (isHidden(altDeg, middleAz)) continue;
      const p = frame.toScreen(altDeg, middleAz);
      if (!p || p.x < 14 || p.y < 14 || p.x > size.width - 40 || p.y > size.height - 14) continue;
      const text = texts.degrees(altDeg);
      ctx.fillText(text, p.x + 4, p.y - 7);
      used.push({ x: p.x + 4, y: p.y - 14, w: ctx.measureText(text).width, h: 14 });
    }
    ctx.textAlign = "center";
    for (let azDeg = 0; azDeg < 360; azDeg += azStepDeg) {
      if (azDeg % 90 === 0 || azDeg === middleAz) continue;
      let altDeg = 1;
      while (altDeg < 40 && isHidden(altDeg, azDeg)) altDeg += 0.5;
      const p = frame.toScreen(altDeg, azDeg);
      if (!p || p.x < 14 || p.y < 14 || p.x > size.width - 14 || p.y > size.height - 14) continue;
      const text = texts.degrees(azDeg);
      ctx.fillText(text, p.x, p.y - 8);
      const width = ctx.measureText(text).width;
      used.push({ x: p.x - width / 2, y: p.y - 15, w: width, h: 14 });
    }
  }

  // Names along the lines
  ctx.font = style.font;
  ctx.letterSpacing = style.letterSpacing;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [id, lineRuns] of Object.entries(runs)) {
    // The full name ("ECLÍPTICA · camino del Sol") or, where it does not
    // fit (the month marks and the planets crowd the ecliptic), the short one
    let text = null;
    let spot = null;
    for (const candidate of [texts[id], texts.short[id]]) {
      spot = placeAlongLine(lineRuns, ctx.measureText(candidate).width, 12, size, used);
      if (spot) {
        text = candidate;
        break;
      }
    }
    if (!spot) continue;
    ctx.save();
    ctx.translate(spot.x, spot.y);
    ctx.rotate(spot.angle);
    ctx.fillStyle = style[id].label;
    ctx.fillText(text, 0, 0);
    ctx.restore();
    used.push(spot.box);
  }
  ctx.restore();
}
