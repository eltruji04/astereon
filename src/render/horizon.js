/**
 * Ground, horizon line and cardinal points.
 *
 * In the stereographic projection the horizon is a circle on the screen.
 * When looking above the horizon, the sky is inside that circle and the
 * ground is everything outside it; when looking below, the other way round.
 */

/**
 * Altitude of the landscape's top edge (the skyline) in a direction, from
 * skylineOf() in landscape3d.js: one value every `stepDeg` of azimuth,
 * joined by straight lines. 0 where nothing rises above the horizon (the
 * river side), and everywhere without a landscape.
 *
 * @param {{stepDeg: number, altDeg: number[]} | null} landscape
 * @param {number} azDeg
 * @returns {number} altitude in degrees
 */
export function skylineAltDeg(landscape, azDeg) {
  if (!landscape) return 0;
  const { stepDeg, altDeg } = landscape;
  const position = (((azDeg % 360) + 360) % 360) / stepDeg;
  const i = Math.floor(position);
  const t = position - i;
  return altDeg[i % altDeg.length] * (1 - t) + altDeg[(i + 1) % altDeg.length] * t;
}

/** Screen points of the whole horizon (at altDeg), one per degree of azimuth. */
function horizonPoints(frame, altDeg = 0) {
  const points = [];
  for (let azDeg = 0; azDeg < 360; azDeg += 1) {
    const p = frame.toScreen(altDeg, azDeg);
    if (p) points.push(p);
  }
  return points;
}

/** Below this view altitude (in degrees, either way) the horizon is drawn as a straight line. */
const LEVEL_ALT_DEG = 1e-6;

/**
 * When the view looks exactly at the horizon, the horizon goes through the
 * middle of the screen as a straight line (a great circle through the
 * view's center): its two ends far off the screen, and the half-plane below
 * it as a polygon. Null otherwise.
 */
export function levelHorizon(size, frame) {
  const { altDeg, azDeg } = frame.view.center;
  if (Math.abs(altDeg) >= LEVEL_ALT_DEG) return null;
  // Two horizon points 90° to each side of the center: always on the plane
  const a = frame.toScreen(0, azDeg - 90);
  const b = frame.toScreen(0, azDeg + 90);
  const down = frame.toScreen(-10, azDeg);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const d = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  let n = { x: -d.y, y: d.x };
  if (n.x * (down.x - a.x) + n.y * (down.y - a.y) < 0) n = { x: -n.x, y: -n.y };
  const far = 4 * (size.width + size.height);
  const from = { x: a.x - d.x * far, y: a.y - d.y * far };
  const to = { x: b.x + d.x * far, y: b.y + d.y * far };
  const shift = (p) => ({ x: p.x + n.x * far, y: p.y + n.y * far });
  return { from, to, below: [from, to, shift(to), shift(from)] };
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {object} style
 * @param {string} style.ground fill color of the ground
 * @param {string} [style.groundBottom] optional second color for a gradient
 * @param {string} style.line horizon line color
 * @param {number} style.lineWidth
 * @param {string} [style.glow] optional soft glow along the horizon
 * @param {number} [altDeg] where the horizon is drawn: 0, or a little lower
 *   seen from high up, where the river meets the sky (the Mirador)
 */
export function drawGround(ctx, size, frame, style, altDeg = 0) {
  const points = horizonPoints(frame, altDeg);
  if (points.length < 3) return;

  const horizonPath = new Path2D();
  const ground = new Path2D();
  const level = levelHorizon(size, frame);
  if (level) {
    // Looking exactly at the horizon (a tour can do it on a small phone):
    // the horizon is a straight line through the middle and its
    // "circle" has no inside. The ground is the half below the line.
    horizonPath.moveTo(level.from.x, level.from.y);
    horizonPath.lineTo(level.to.x, level.to.y);
    level.below.forEach((p, i) => (i === 0 ? ground.moveTo(p.x, p.y) : ground.lineTo(p.x, p.y)));
    ground.closePath();
  } else {
    points.forEach((p, i) => (i === 0 ? horizonPath.moveTo(p.x, p.y) : horizonPath.lineTo(p.x, p.y)));
    horizonPath.closePath();

    // Ground fill: outside the horizon circle when looking up (normal case),
    // inside it when looking down.
    if (frame.view.center.altDeg >= 0) {
      ground.rect(0, 0, size.width, size.height);
    }
    ground.addPath(horizonPath);
  }

  const straightAhead = frame.toScreen(0, frame.view.center.azDeg);
  if (style.groundBottom && straightAhead) {
    const gradient = ctx.createLinearGradient(0, straightAhead.y, 0, size.height);
    gradient.addColorStop(0, style.ground);
    gradient.addColorStop(1, style.groundBottom);
    ctx.fillStyle = gradient;
  } else {
    ctx.fillStyle = style.ground;
  }
  ctx.fill(ground, "evenodd");

  if (style.glow) {
    ctx.strokeStyle = style.glow;
    ctx.lineWidth = 10;
    ctx.stroke(horizonPath);
  }
  ctx.strokeStyle = style.line;
  ctx.lineWidth = style.lineWidth;
  ctx.stroke(horizonPath);
}

/**
 * Only the horizon line, without the ground: used when the landscape layer
 * is hidden, so objects below the horizon can be seen.
 */
export function drawHorizonLine(ctx, frame, style) {
  const points = horizonPoints(frame);
  if (points.length < 3) return;
  ctx.save();
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.setLineDash([6, 6]); // dashed: it is still there, just not hiding anything
  ctx.strokeStyle = style.line;
  ctx.lineWidth = style.lineWidth;
  ctx.stroke();
  ctx.restore();
}

/**
 * Labels for the cardinal points, just below the horizon.
 *
 * @param {string[]} labels 8 labels: N, NE, E, SE, S, SW, W, NW (from i18n)
 * @param {{color: string, font: string, offset: number}} style
 */
export function drawCardinals(ctx, size, frame, labels, style) {
  ctx.save();
  ctx.font = style.font;
  ctx.fillStyle = style.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  labels.forEach((label, i) => {
    const p = frame.toScreen(0, i * 45);
    if (!p) return;
    const y = p.y + style.offset;
    const margin = 14;
    if (p.x < margin || p.x > size.width - margin || y < 0 || y > size.height - margin) return;
    ctx.fillText(label, p.x, y);
  });
  ctx.restore();
}
