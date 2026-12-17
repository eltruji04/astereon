/**
 * Small arrows at the edge of the screen for what is out of view: the
 * object chosen (in the search, a tour or an event), in violet, and the
 * Moon and the planets that can be seen now, in white. Each one sits where
 * the line from the middle of the screen toward the object meets the edge,
 * with its name beside it; tapping it flies the view there.
 *
 * "The edge" is the free part of the screen: under the buttons at the top
 * and above the time control (or a tour's card) and the buttons over it.
 */

/** Arrows closer than this would overlap: the less important one is left out. */
export const MIN_GAP_PX = 34;

/**
 * Where an arrow and its name are drawn, as two boxes, to keep the next
 * arrows off them. Same numbers as src/styles/sky.css: a 44 px button
 * centered on the arrow, the name 36 px from its far side, 16 px tall.
 *
 * @returns {Array<{x: number, y: number, w: number, h: number}>}
 */
export function arrowBoxes({ x, y, side }, nameWidth) {
  const arrow = { x: x - 12, y: y - 12, w: 24, h: 24 };
  const name = {
    right: { x: x - 14 - nameWidth, y: y - 8, w: nameWidth, h: 16 },
    left: { x: x + 14, y: y - 8, w: nameWidth, h: 16 },
    top: { x: x - nameWidth / 2, y: y + 14, w: nameWidth, h: 16 },
    bottom: { x: x - nameWidth / 2, y: y - 30, w: nameWidth, h: 16 },
  }[side];
  return [arrow, name];
}

const PAD_PX = 4;
const overlaps = (a, b) =>
  a.x < b.x + b.w + PAD_PX && b.x < a.x + a.w + PAD_PX && a.y < b.y + b.h + PAD_PX && b.y < a.y + a.h + PAD_PX;

/**
 * Where an arrow toward a point goes, or null if the point is inside the box
 * (it is on screen: no arrow). The arrow goes `inset` pixels inside the
 * box, so it is drawn whole.
 *
 * @param {{x: number, y: number}} point where the object would be drawn, in CSS
 *   pixels (far outside the screen if it is behind the viewer)
 * @param {{left: number, right: number, top: number, bottom: number}} box the free part of the screen
 * @param {number} [inset] CSS pixels between the arrow and the box's edge
 * @returns {{x: number, y: number, angleDeg: number, side: "left" | "right" | "top" | "bottom"} | null}
 *   angleDeg: the arrow's direction, 0 to the right, 90 down (as on screen);
 *   side: which edge it is on, so the name goes on the inner side
 */
export function edgePoint(point, free, inset = 0) {
  if (point.x > free.left && point.x < free.right && point.y > free.top && point.y < free.bottom) return null;
  const box = {
    left: free.left + inset,
    right: free.right - inset,
    top: free.top + inset,
    bottom: free.bottom - inset,
  };
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const dx = point.x - cx;
  const dy = point.y - cy;
  // How far along the line from the center to the point each edge is met
  const sx = dx > 0 ? (box.right - cx) / dx : dx < 0 ? (box.left - cx) / dx : Infinity;
  const sy = dy > 0 ? (box.bottom - cy) / dy : dy < 0 ? (box.top - cy) / dy : Infinity;
  const s = Math.min(sx, sy);
  const side = sx < sy ? (dx > 0 ? "right" : "left") : dy > 0 ? "bottom" : "top";
  return { x: cx + dx * s, y: cy + dy * s, angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI, side };
}

/**
 * The arrows to draw, most important first: an object on screen, or one whose
 * arrow or name would touch an arrow already placed, gets none.
 *
 * @template {{altDeg: number, azDeg: number, name?: string}} T
 * @param {T[]} items most important first
 * @param {(altDeg: number, azDeg: number) => {x: number, y: number} | null} toScreen
 *   from fitView (null: straight behind the viewer, no direction)
 * @param {{left: number, right: number, top: number, bottom: number}} box the free part of the screen
 * @param {{inset?: number, minGapPx?: number, nameWidth?: (name: string) => number}} [options]
 *   inset: CSS pixels between the arrows and the box's edge; nameWidth: how wide a name is
 *   written (12 px Inter: about 7 px a letter)
 * @returns {Array<T & {x: number, y: number, angleDeg: number, side: string}>}
 */
export function placeArrows(
  items,
  toScreen,
  box,
  { inset = 0, minGapPx = MIN_GAP_PX, nameWidth = (name) => 7 * name.length } = {},
) {
  const placed = [];
  const taken = [];
  for (const item of items) {
    const point = toScreen(item.altDeg, item.azDeg);
    if (!point) continue;
    const edge = edgePoint(point, box, inset);
    if (!edge) continue;
    if (placed.some((other) => Math.hypot(other.x - edge.x, other.y - edge.y) < minGapPx)) continue;
    const boxes = arrowBoxes(edge, nameWidth(item.name ?? ""));
    if (boxes.some((b) => taken.some((t) => overlaps(b, t)))) continue;
    taken.push(...boxes);
    placed.push({ ...item, ...edge });
  }
  return placed;
}

/**
 * The layer of arrows over the sky. Buttons are kept from frame to frame
 * (one per object), so dragging the sky only moves them.
 *
 * @param {HTMLElement} element empty container over the sky
 * @param {object} options
 * @param {(name: string) => string} options.label what a screen reader says for an arrow
 * @param {(item: object) => void} options.onChoose an arrow was tapped
 * @returns {{update: (arrows: Array<{key: string, name: string, chosen: boolean, x: number, y: number,
 *   angleDeg: number, side: string}>) => void}}
 */
export function createEdgeArrows(element, { label, onChoose }) {
  const buttons = new Map(); // key → {button, item}

  element.addEventListener("click", (event) => {
    const key = event.target.closest("[data-arrow]")?.dataset.arrow;
    const entry = key && buttons.get(key);
    if (entry) onChoose(entry.item);
  });

  return {
    update(arrows) {
      const keys = new Set(arrows.map((arrow) => arrow.key));
      for (const [key, { button }] of buttons) {
        if (keys.has(key)) continue;
        button.remove();
        buttons.delete(key);
      }
      for (const arrow of arrows) {
        let entry = buttons.get(arrow.key);
        if (!entry) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "edge-arrow";
          button.dataset.arrow = arrow.key;
          button.innerHTML = '<i aria-hidden="true"></i><span aria-hidden="true"></span>';
          element.append(button);
          entry = { button };
          buttons.set(arrow.key, entry);
        }
        entry.item = arrow;
        const { button } = entry;
        button.style.transform = `translate(${arrow.x.toFixed(1)}px, ${arrow.y.toFixed(1)}px)`;
        button.firstChild.style.transform = `rotate(${arrow.angleDeg.toFixed(1)}deg)`;
        if (button.lastChild.textContent !== arrow.name) {
          button.lastChild.textContent = arrow.name;
          button.setAttribute("aria-label", label(arrow.name));
        }
        button.className = `edge-arrow side-${arrow.side}${arrow.chosen ? " is-chosen" : ""}`;
      }
    },
  };
}
