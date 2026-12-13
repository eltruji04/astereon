/**
 * Step 42 (option B): an object's path during the night, a continuous line
 * with a dot every hour and the time every 2 hours. The part already
 * travelled (before the moment shown) is fainter. Drawn before the ground
 * and the landscape, which hide what is below the horizon.
 */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{toScreen: (altDeg: number, azDeg: number) => {x: number, y: number} | null}} frame
 * @param {{points: Array<{date: Date, altDeg: number, azDeg: number}>,
 *   hours: Array<{date: Date, altDeg: number, azDeg: number, label: string | null}>}} path
 *   label: the time to write next to that hour's dot, or null
 * @param {Date} date the moment shown
 * @param {object} style SKY_STYLE.path
 */
export function drawSkyPath(ctx, frame, path, date, style) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = style.width;
  // Two strokes: the part already travelled, then the rest
  for (const past of [true, false]) {
    ctx.strokeStyle = past ? style.pastLine : style.line;
    ctx.beginPath();
    let open = false;
    for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i - 1];
      const b = path.points[i];
      // A stretch is travelled once its end is no later than the moment shown
      if (+b.date <= +date !== past) {
        open = false;
        continue;
      }
      const from = frame.toScreen(a.altDeg, a.azDeg);
      const to = frame.toScreen(b.altDeg, b.azDeg);
      // Off the drawable part of the sphere (right behind the viewer)
      if (!from || !to) {
        open = false;
        continue;
      }
      if (!open) ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      open = true;
    }
    ctx.stroke();
  }

  ctx.font = style.label.font;
  ctx.textBaseline = "middle";
  for (const hour of path.hours) {
    const point = frame.toScreen(hour.altDeg, hour.azDeg);
    if (!point) continue;
    const past = hour.date <= date;
    ctx.fillStyle = past ? style.pastLine : style.dot;
    ctx.beginPath();
    ctx.arc(point.x, point.y, style.dotRadius, 0, Math.PI * 2);
    ctx.fill();
    if (hour.label) {
      ctx.fillStyle = past ? style.pastLabel : style.label.color;
      ctx.fillText(hour.label, point.x + style.dotRadius + 4, point.y - 8);
    }
  }
  ctx.restore();
}
