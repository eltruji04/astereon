/**
 * Draws the sky: background, stars, Sun, Moon and planets, ground, horizon
 * and cardinal points, using the stereographic projection.
 */

import { createSkyContext, starToHorizontal } from "../astro/coordinates.js";
import { drawBodies } from "./bodies.js";
import { drawCardinals, drawGround, drawHorizonLine, skylineAltDeg } from "./horizon.js";
import { drawPanorama } from "./landscape3d.js";
import { drawSelection } from "./selection.js";
import { fitView } from "./projection.js";
import { starColor, starRadius } from "./starStyle.js";

/** Layers shown when nothing else is said: all of them. */
export const ALL_LAYERS = { names: true, planets: true, stars: true, landscape: true };

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size in CSS pixels
 * @param {object} scene
 * @param {Array} scene.stars from stars.json
 * @param {Array} scene.bodies Sun, Moon and planets from solarSystemPositions()
 * @param {Date} scene.date moment to show
 * @param {{latDeg: number, lonDeg: number}} scene.observer
 * @param {{azDeg: number, altDeg: number, fovDeg: number}} scene.view where we look
 * @param {object} scene.style colors and sizes (see src/render/theme.js)
 * @param {object} scene.texts from i18n (cardinals, bodies, selection)
 * @param {{kind: string, id: string} | null} [scene.selected] object to highlight
 * @param {{skyline: {stepDeg: number, altDeg: number[]}, panorama: HTMLCanvasElement | null} | null}
 *   [scene.landscape] the 3D landscape (step 20): its panorama is drawn on the horizon, and
 *   whatever is behind its skyline is hidden, like in the real sky
 * @param {{names: boolean, planets: boolean, stars: boolean, landscape: boolean}} [scene.layers]
 *   what to show (step 18); everything by default. Without the landscape,
 *   objects below the horizon are drawn too.
 * @returns {import("../ui/picking.js").Hit[]} where each object was drawn, for taps
 */
export function drawSky(ctx, size, scene) {
  const { stars, bodies, date, observer, view, style, texts, selected = null } = scene;
  const layers = { ...ALL_LAYERS, ...scene.layers };
  // With the landscape layer on, objects behind the ground or a building are hidden
  const landscape = layers.landscape ? (scene.landscape ?? null) : null;
  const hidden = (altDeg, azDeg) => layers.landscape && altDeg < skylineAltDeg(landscape?.skyline, azDeg);
  ctx.fillStyle = style.background;
  ctx.fillRect(0, 0, size.width, size.height);

  const sky = createSkyContext(date, observer);
  const frame = fitView(size, view);
  const hits = [];

  const starLabels = [];
  for (const star of layers.stars ? stars : []) {
    const { altDeg, azDeg } = starToHorizontal(star, sky);
    if (hidden(altDeg, azDeg)) continue; // behind the ground or the landscape

    const point = frame.toScreen(altDeg, azDeg);
    if (!point) continue;
    const radius = starRadius(star.mag, style.star.sizes);
    const reach = radius * (style.star.halo ? 4 : 1);
    if (
      point.x < -reach ||
      point.y < -reach ||
      point.x > size.width + reach ||
      point.y > size.height + reach
    ) {
      continue; // off screen
    }

    // Night mode gives every star the same red; otherwise, its real tint
    const color = style.star.color ?? starColor(star.colorIndex, style.star.saturation);

    // Soft glow around the brightest stars
    if (style.star.halo && star.mag < 1.5) {
      const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, reach);
      glow.addColorStop(0, color.replace("rgb", "rgba").replace(")", ", 0.35)"));
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(point.x - reach, point.y - reach, reach * 2, reach * 2);
    }

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fill();

    if (layers.names && star.name && star.mag < style.starNames.maxMag) {
      starLabels.push({ x: point.x, y: point.y, radius, id: star.id, text: texts.pick(star.name) });
    }

    hits.push({
      kind: "star",
      id: star.id,
      x: point.x,
      y: point.y,
      radius,
      mag: star.mag,
      name: texts.pick(star.name),
    });
  }

  const selectedBodyId = selected?.kind === "body" ? selected.id : null;
  if (layers.planets) {
    hits.push(
      ...drawBodies(ctx, size, frame, bodies, style.bodies, texts.bodies, {
        selectedId: selectedBodyId,
        showNames: layers.names,
        belowHorizon: !layers.landscape,
        isHidden: hidden,
      }),
    );
  }

  // Names of the brightest stars (the selected one gets its name in the selection)
  ctx.save();
  ctx.font = style.bodies.label.font;
  ctx.fillStyle = style.starNames.color;
  ctx.textBaseline = "middle";
  const unselected = starLabels.filter((l) => !(selected?.kind === "star" && selected.id === l.id));
  for (const label of placeLabels(unselected, (text) => ctx.measureText(text).width, style.bodies.label.gap)) {
    ctx.fillText(label.text, label.x, label.y);
  }
  ctx.restore();

  if (layers.landscape) {
    drawGround(ctx, size, frame, style.horizon);
    if (landscape?.panorama) drawPanorama(ctx, size, frame, landscape.panorama);
  } else {
    drawHorizonLine(ctx, frame, style.horizon);
  }
  drawCardinals(ctx, size, frame, texts.cardinals, style.cardinals);

  const selectedHit =
    selected && hits.find((hit) => hit.kind === selected.kind && hit.id === selected.id);
  if (selectedHit) {
    drawSelection(ctx, size, selectedHit, style.selection, selectionLabel(selectedHit, texts));
  }

  return hits;
}

/**
 * Where to write each star name so they do not run into each other or into
 * another named star. Names go to the right of their star; if that space is
 * taken, to the left; if both are, the name is left out. Stars come
 * brightest first, so the brighter star keeps its name.
 *
 * @param {Array<{x: number, y: number, radius: number, text: string}>} labels
 * @param {(text: string) => number} measure text width in CSS pixels
 * @param {number} gap space between a star and its name
 * @returns {Array<{x: number, y: number, text: string}>} left end of each name to draw
 */
export function placeLabels(labels, measure, gap) {
  const HEIGHT = 14;
  const taken = labels.map((l) => box(l.x - l.radius - 2, l.y - l.radius - 2, 2 * l.radius + 4, 2 * l.radius + 4));
  const placed = [];
  for (const label of labels) {
    const width = measure(label.text);
    const right = box(label.x + label.radius + gap, label.y - HEIGHT / 2, width, HEIGHT);
    const left = box(label.x - label.radius - gap - width, label.y - HEIGHT / 2, width, HEIGHT);
    const index = labels.indexOf(label);
    const own = taken[index];
    // A star right on top of a brighter named star gets no name of its own
    // (Toliman is 0.003° from Rigil Kentaurus)
    if (taken.slice(0, index).some((t) => overlaps(own, t))) continue;
    const free = (b) => !taken.some((t) => t !== own && overlaps(b, t));
    const spot = free(right) ? right : free(left) ? left : null;
    if (!spot) continue;
    taken.push(spot);
    placed.push({ x: spot.x, y: label.y, text: label.text });
  }
  return placed;
}

const box = (x, y, w, h) => ({ x, y, w, h });
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Name shown next to the selection ring. */
function selectionLabel(hit, texts) {
  if (hit.name) return hit.name;
  return texts.selection.unnamedStar(texts.formatNumber(hit.mag, 1));
}
