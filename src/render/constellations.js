/**
 * Constellation lines and names.
 *
 * The lines join the stars of each constellation's usual figure, like the
 * Southern Cross. They come from public/data/constellations.json (generated
 * by scripts/data/build_constellations.py from d3-celestial). Every point is a
 * J2000 sky position, turned into altitude and azimuth like a star.
 */

import { DEG_TO_RAD } from "../astro/angles.js";
import { starToHorizontal } from "../astro/coordinates.js";
import { fillLabel } from "./labelHalo.js";

/**
 * Which constellations get their name written, by how spread out the sky is
 * on screen: the most prominent ones (rank 1) always; the others only when
 * zoomed in enough, so a phone screen does not fill up with names.
 *
 * @param {number} rank 1 (most prominent) to 3 (faintest), from d3-celestial
 * @param {number} pxPerDeg pixels per degree at the center of the screen
 * @param {{2: number, 3: number}} minPxPerDeg how zoomed in ranks 2 and 3 need
 */
export function showsName(rank, pxPerDeg, minPxPerDeg) {
  return rank <= 1 || pxPerDeg >= minPxPerDeg[rank];
}

/**
 * Shortens a segment by `gap` pixels at each end, so lines stop just before
 * the stars instead of running into them. Too short a segment is dropped.
 *
 * @returns {[{x: number, y: number}, {x: number, y: number}] | null}
 */
export function trimSegment(a, b, gap) {
  if (gap <= 0) return [a, b];
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length <= 2 * gap + 2) return null;
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  return [
    { x: a.x + ux * gap, y: a.y + uy * gap },
    { x: b.x - ux * gap, y: b.y - uy * gap },
  ];
}

/** Position of a [raHours, decDeg] point at the moment shown. */
const toHorizontal = ([raHours, decDeg], sky) => starToHorizontal({ raHours, decDeg }, sky);

/**
 * Draws every constellation's lines (under the stars).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {Array} constellations from constellations.json
 * @param {ReturnType<import("../astro/coordinates.js").createSkyContext>} sky
 * @param {object} style style.constellations from theme.js
 * @param {string | null} [selectedId] constellation chosen in the search: drawn stronger
 */
export function drawConstellationLines(ctx, size, frame, constellations, sky, style, selectedId = null) {
  const margin = 40;
  const onScreen = (p) => p.x > -margin && p.y > -margin && p.x < size.width + margin && p.y < size.height + margin;

  // The chosen constellation last, so it is drawn on top
  const ordered = [...constellations].sort((a, b) => (a.id === selectedId) - (b.id === selectedId));
  ctx.save();
  ctx.lineCap = "round";
  for (const constellation of ordered) {
    const look = constellation.id === selectedId ? { ...style.line, ...style.selected.line } : style.line;
    ctx.strokeStyle = look.color;
    ctx.lineWidth = look.width;
    ctx.setLineDash(look.dash ?? []);
    ctx.beginPath();
    for (const line of constellation.lines) {
      let previous = null;
      for (const point of line) {
        const { altDeg, azDeg } = toHorizontal(point, sky);
        const current = frame.toScreen(altDeg, azDeg);
        if (previous && current && (onScreen(previous) || onScreen(current))) {
          const segment = trimSegment(previous, current, look.gap);
          if (segment) {
            ctx.moveTo(segment[0].x, segment[0].y);
            ctx.lineTo(segment[1].x, segment[1].y);
          }
        }
        previous = current;
      }
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Where a name may go: on its point, or a little below or above it if that
 * is taken. The constellation chosen in the search tries further away too.
 */
const NAME_SHIFTS_PX = [0, 16, -16];
const CHOSEN_NAME_SHIFTS_PX = [0, 16, -16, 32, -32, 48, -48];
const NAME_HEIGHT_PX = 16;

/**
 * Writes the names that fit: the most prominent constellations first, and
 * never on top of a bright star, a star's name or another constellation's
 * name. The constellation chosen in the search always gets its name, even
 * if no free spot is left. Serpens has two parts, so it has two names.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {Array} constellations from constellations.json
 * @param {ReturnType<import("../astro/coordinates.js").createSkyContext>} sky
 * @param {object} style style.constellations from theme.js
 * @param {object} options
 * @param {(id: string) => string} options.name name to write, like "Cruz del Sur"
 * @param {string | null} [options.selectedId] constellation chosen in the search: always named, stronger
 * @param {(altDeg: number, azDeg: number) => boolean} options.isHidden behind the landscape
 * @param {Array<{x: number, y: number, w: number, h: number}>} [options.taken] boxes already used on screen
 */
export function drawConstellationNames(ctx, size, frame, constellations, sky, style, options) {
  const { name, selectedId = null, isHidden, taken = [] } = options;
  const pxPerDeg = frame.scale * DEG_TO_RAD;
  const used = [...taken];
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // The chosen one first, then the most prominent: they keep their place if names collide
  const ordered = [...constellations].sort((a, b) => (b.id === selectedId) - (a.id === selectedId) || a.rank - b.rank);
  for (const constellation of ordered) {
    const chosen = constellation.id === selectedId;
    if (!chosen && !showsName(constellation.rank, pxPerDeg, style.label.minPxPerDeg)) continue;
    const look = chosen ? { ...style.label, ...style.selected.label } : style.label;
    const text = look.uppercase ? name(constellation.id).toUpperCase() : name(constellation.id);
    ctx.font = look.font;
    if ("letterSpacing" in ctx) ctx.letterSpacing = look.letterSpacing ?? "0px";
    const width = ctx.measureText(text).width;
    for (const point of constellation.labels) {
      const { altDeg, azDeg } = toHorizontal(point, sky);
      const p = frame.toScreen(altDeg, azDeg);
      if (!p) continue;
      const spots = (chosen ? CHOSEN_NAME_SHIFTS_PX : NAME_SHIFTS_PX)
        .map((shift) => ({
          y: p.y + shift,
          box: { x: p.x - width / 2 - 3, y: p.y + shift - NAME_HEIGHT_PX / 2, w: width + 6, h: NAME_HEIGHT_PX },
          // The bottom of the name must clear the ground and the landscape
          // (one pixel is about 1/pxPerDeg degrees of altitude)
          hidden: isHidden(altDeg - (shift + NAME_HEIGHT_PX / 2) / pxPerDeg, azDeg),
        }))
        .filter(
          ({ box, hidden }) =>
            !hidden && box.x >= 0 && box.x + box.w <= size.width && box.y >= 0 && box.y + box.h <= size.height,
        );
      const spot = spots.find(({ box }) => !used.some((t) => overlaps(box, t))) ?? (chosen ? spots[0] : null);
      if (!spot) continue;
      used.push(spot.box);
      ctx.fillStyle = look.color;
      fillLabel(ctx, text, p.x, spot.y, look.halo);
    }
  }
  ctx.restore();
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
