/**
 * The icon at the top of a satellite's card (kept apart from card.js so it
 * can be tested without a page).
 */

import { SHAPES } from "../../render/satellites.js";

/**
 * The satellite's silhouette, as on the sky (src/render/satellites.js),
 * upright and bigger: modules solid and panels half filled with their
 * cells in sunlight, only outlines in the Earth's shadow.
 */
export function satelliteIconSvg(id, lit, style) {
  const shape = SHAPES[id];
  if (!shape) return "";
  const { color, cellColor } = style;
  const rects = [...shape.truss, ...shape.panels, ...shape.bodies, ...shape.lines];
  const x0 = Math.min(...rects.flatMap((r) => [r[0], r[2]]));
  const x1 = Math.max(...rects.flatMap((r) => [r[0], r[2]]));
  const y0 = Math.min(...rects.flatMap((r) => [r[1], r[3]]));
  const y1 = Math.max(...rects.flatMap((r) => [r[1], r[3]]));
  // Fit in the 56 × 40 box with 3 units of margin, centered
  const k = Math.min(50 / (x1 - x0), 34 / (y1 - y0));
  const X = (x) => +(28 + (x - (x0 + x1) / 2) * k).toFixed(2);
  const Y = (y) => +(20 + (y - (y0 + y1) / 2) * k).toFixed(2);
  const box = ([a, b, c, d, kind], attrs) => {
    const w = +((c - a) * k).toFixed(2);
    const h = +((d - b) * k).toFixed(2);
    const rx = kind === "round" ? ` rx="${+(Math.min(w, h) * 0.35).toFixed(2)}"` : "";
    return `<rect x="${X(a)}" y="${Y(b)}" width="${w}" height="${h}"${rx} ${attrs}/>`;
  };
  const line = (x, y, x2, y2, width) =>
    `<path d="M${X(x)} ${Y(y)}L${X(x2)} ${Y(y2)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;

  const parts = [];
  for (const [a, b, c, d] of shape.truss) parts.push(line(a, (b + d) / 2, c, (b + d) / 2, 1.6));
  for (const [a, b, c, d] of shape.lines) parts.push(line(a, b, c, d, 1.2));
  for (const panel of shape.panels) {
    parts.push(
      box(
        panel,
        lit
          ? `fill="${color}" fill-opacity=".55" stroke="${color}" stroke-width="1"`
          : `fill="none" stroke="${color}" stroke-width="1.2"`,
      ),
    );
    const [a, b, c, d] = panel;
    if (!lit) continue;
    const long = d - b > c - a;
    for (let n = 1; n < shape.cells; n++) {
      const f = n / shape.cells;
      if (long)
        parts.push(`<path d="M${X(a)} ${Y(b + (d - b) * f)}H${X(c)}" stroke="${cellColor}" stroke-width=".8"/>`);
      else parts.push(`<path d="M${X(a + (c - a) * f)} ${Y(b)}V${Y(d)}" stroke="${cellColor}" stroke-width=".8"/>`);
    }
  }
  for (const body of shape.bodies) {
    parts.push(box(body, lit ? `fill="${color}"` : `fill="none" stroke="${color}" stroke-width="1.2"`));
  }
  return `<svg viewBox="0 0 56 40" aria-hidden="true">${parts.join("")}</svg>`;
}
