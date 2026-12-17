/**
 * The selection ring, like the mockup: a violet ring around the chosen
 * object, a fainter outer ring, and the object's name in a small pill.
 */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size screen size, to keep the name on screen
 * @param {import("../ui/sky/picking.js").Hit} hit the selected object, where it was drawn
 * @param {object} style SKY_STYLE.selection
 * @param {string} label text next to the ring
 * @param {{hidden?: boolean}} [options] hidden: the object is behind the
 *   ground or the landscape, so it is not drawn; a dashed ring shows where
 *   it is, on top of the landscape
 */
export function drawSelection(ctx, size, hit, style, label, { hidden = false } = {}) {
  const ring = Math.max(hit.radius + style.gap, style.minRadius);
  ctx.save();

  ctx.lineWidth = 2;
  ctx.strokeStyle = style.ring;
  ctx.setLineDash(hidden ? [4, 4] : []);
  ctx.beginPath();
  ctx.arc(hit.x, hit.y, ring, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (hidden) {
    // A small dot where the object is
    ctx.fillStyle = style.ring;
    ctx.beginPath();
    ctx.arc(hit.x, hit.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.lineWidth = 1;
    ctx.strokeStyle = style.outerRing;
    ctx.beginPath();
    ctx.arc(hit.x, hit.y, ring + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawLabel(ctx, size, hit.x, hit.y, ring, style, label);
  ctx.restore();
}

/**
 * A name in a rounded pill, to the right of a point (leaving `gapPx` free
 * around it), or to the left if it would not fit on the screen. With
 * gapPx = null, centered on the point (a constellation's name).
 */
export function drawLabel(ctx, size, px, py, gapPx, style, label) {
  ctx.save();
  ctx.font = style.label.font;
  ctx.textBaseline = "middle";
  const paddingX = 10;
  const margin = 8;
  const height = 26;
  const width = ctx.measureText(label).width + paddingX * 2;
  let x;
  if (gapPx === null) {
    x = Math.min(Math.max(px - width / 2, margin), size.width - width - margin);
  } else {
    x = px + gapPx + 12;
    if (x + width > size.width - margin) x = px - gapPx - 12 - width;
  }
  const y = Math.min(Math.max(py - height / 2, margin), size.height - height - margin);

  ctx.fillStyle = style.label.background;
  ctx.strokeStyle = style.label.border;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, height / 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = style.label.color;
  ctx.fillText(label, x + paddingX, y + height / 2 + 1);

  ctx.restore();
}
