/**
 * Step 42 (option B): star trails, like a long-exposure photo. While the
 * night plays (▶), every frame adds a short segment from where each bright
 * star and planet was drawn to where it is now, on a canvas of its own that
 * is kept between frames. Looking south, the trails draw circles around the
 * south celestial pole.
 *
 * The trails are in screen pixels, so they only make sense for one view:
 * if the view, the screen size or the colors change, they start again. If
 * the time changes without playing (the time bar, an event), too.
 */

/**
 * @param {() => HTMLCanvasElement} createCanvas a new, empty canvas
 * @returns {{canvas: HTMLCanvasElement, recording: boolean, key: string, date: Date | null,
 *   previous: Map<string, {x: number, y: number}>}} recording: true while the night plays
 */
export function createTrails(createCanvas) {
  return { canvas: createCanvas(), recording: false, key: "", date: null, previous: new Map() };
}

/** Starts again, empty. */
export function resetTrails(trails) {
  trails.canvas.getContext("2d").clearRect(0, 0, trails.canvas.width, trails.canvas.height);
  trails.previous.clear();
  trails.date = null;
}

/**
 * Before drawing a frame: empties the trails if they no longer match what is
 * on screen, and makes their canvas the size of the sky's.
 *
 * @param {object} trails from createTrails()
 * @param {string} key the view, screen size and colors, as one text
 * @param {Date} date the moment shown
 * @param {number} widthPx height and width of the sky's canvas, in device pixels
 * @param {number} heightPx
 */
export function prepareTrails(trails, key, date, widthPx, heightPx) {
  const timeJumped = !trails.recording && trails.date && +trails.date !== +date;
  if (trails.canvas.width !== widthPx || trails.canvas.height !== heightPx) {
    trails.canvas.width = widthPx; // resizing also empties it
    trails.canvas.height = heightPx;
    trails.previous.clear();
    trails.date = null;
  }
  if (trails.key !== key || timeJumped) resetTrails(trails);
  trails.key = key;
}

/**
 * Adds one frame: a segment from each object's previous position to its new
 * one. Objects not seen in this frame (set, hidden by the landscape, too
 * faint for the sky) lose their last position, so they never get a segment
 * across the screen when they come back.
 *
 * @param {object} trails
 * @param {Array<{key: string, x: number, y: number, width: number, color: string}>} points
 *   in CSS pixels
 * @param {Date} date
 * @param {number} ratio device pixels per CSS pixel
 * @param {object} style SKY_STYLE.trails
 * @param {number} maxStepPx longer segments are skipped (a jump, not a movement)
 */
export function addTrailStep(trails, points, date, ratio, style, maxStepPx) {
  const ctx = trails.canvas.getContext("2d");
  ctx.save();
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.globalAlpha = style.alpha;
  ctx.lineCap = "round";
  const seen = new Map();
  for (const point of points) {
    const before = trails.previous.get(point.key);
    if (before && Math.hypot(point.x - before.x, point.y - before.y) < maxStepPx) {
      ctx.strokeStyle = point.color;
      ctx.lineWidth = point.width;
      ctx.beginPath();
      ctx.moveTo(before.x, before.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    }
    seen.set(point.key, { x: point.x, y: point.y });
  }
  ctx.restore();
  trails.previous = seen;
  trails.date = date;
}

/** Copies the trails onto the sky. */
export function drawTrails(ctx, size, trails) {
  ctx.drawImage(trails.canvas, 0, 0, size.width, size.height);
}
