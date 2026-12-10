/**
 * The selection ring, like the mockup: a violet ring around the chosen
 * object, a fainter outer ring, and the object's name in a small pill.
 */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size screen size, to keep the name on screen
 * @param {import("../ui/picking.js").Hit} hit the selected object, where it was drawn
 * @param {object} style SKY_STYLE.selection
 * @param {string} label text next to the ring
 */
export function drawSelection(ctx, size, hit, style, label) {
  const ring = Math.max(hit.radius + style.gap, style.minRadius);
  ctx.save();

  ctx.lineWidth = 2;
  ctx.strokeStyle = style.ring;
  ctx.beginPath();
  ctx.arc(hit.x, hit.y, ring, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.strokeStyle = style.outerRing;
  ctx.beginPath();
  ctx.arc(hit.x, hit.y, ring + 5, 0, Math.PI * 2);
  ctx.stroke();

  // Name in a rounded pill to the right of the ring, or to the left if it
  // would not fit on the screen
  ctx.font = style.label.font;
  ctx.textBaseline = "middle";
  const paddingX = 10;
  const margin = 8;
  const height = 26;
  const width = ctx.measureText(label).width + paddingX * 2;
  let x = hit.x + ring + 12;
  if (x + width > size.width - margin) x = hit.x - ring - 12 - width;
  const y = Math.min(Math.max(hit.y - height / 2, margin), size.height - height - margin);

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
