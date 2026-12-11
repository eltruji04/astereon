/**
 * Draws the sky: background, stars, Sun, Moon and planets, ground, horizon
 * and cardinal points, using the stereographic projection.
 */

import { createSkyContext, starToHorizontal } from "../astro/coordinates.js";
import { drawBodies } from "./bodies.js";
import { drawConstellationLines, drawConstellationNames } from "./constellations.js";
import { drawDeepSky, drawDeepSkyNames } from "./deepsky.js";
import { drawCardinals, drawGround, drawHorizonLine, skylineAltDeg } from "./horizon.js";
import { drawPanorama } from "./landscape3d.js";
import { drawSatellites, satellitesAt } from "./satellites.js";
import { drawLabel, drawSelection } from "./selection.js";
import { fitView } from "./projection.js";
import { starColor, starRadius } from "./starStyle.js";

/** Layers shown when nothing else is said: all of them, in the order the layers panel lists them. */
export const ALL_LAYERS = {
  names: true,
  planets: true,
  stars: true,
  constellations: true,
  deepsky: true,
  satellites: true,
  landscape: true,
};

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
 * @param {{altDeg: number, azDeg: number, name: string} | null} [scene.selectedPosition]
 *   where the selected object is and its name: if the landscape hides it, a
 *   dashed ring is drawn there on top of the landscape (for a constellation,
 *   its lines)
 *   (a constellation chosen in the search is highlighted by drawing it stronger)
 * @param {Array} [scene.constellations] from constellations.json (step 24); none until it loads
 * @param {Array} [scene.deepSky] from deepsky.json (step 26): galaxies, clusters and nebulae
 * @param {Array<{id: string, record: object}>} [scene.satellites] the ISS, Tiangong and Hubble (step 27),
 *   ready for SGP4 (see src/astro/satellites.js)
 * @param {{skyline: {stepDeg: number, altDeg: number[]}, panorama: HTMLCanvasElement | null} | null}
 *   [scene.landscape] the 3D landscape (step 20): its panorama is drawn on the horizon, and
 *   whatever is behind its skyline is hidden, like in the real sky
 * @param {{names: boolean, planets: boolean, stars: boolean, constellations: boolean, deepsky: boolean,
 *   satellites: boolean, landscape: boolean}} [scene.layers]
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

  // Constellation lines go under the stars; the ground drawn later covers
  // whatever part is below the horizon
  const showConstellations = layers.constellations && scene.constellations?.length > 0;
  const selectedConstellation = selected?.kind === "constellation" ? selected.id : null;
  if (showConstellations) {
    drawConstellationLines(ctx, size, frame, scene.constellations, sky, style.constellations, selectedConstellation);
  }

  // Galaxies, clusters and nebulae are patches of sky: under the stars too
  const deepSkyHits =
    layers.deepsky && scene.deepSky?.length
      ? drawDeepSky(ctx, size, frame, scene.deepSky, sky, style.deepSky, { pick: texts.pick, isHidden: hidden })
      : [];
  hits.push(...deepSkyHits);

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

  // Satellites go over everything else in the sky: they are much closer
  if (layers.satellites && scene.satellites?.length) {
    hits.push(
      ...drawSatellites(ctx, size, frame, satellitesAt(scene.satellites, date, observer), style.satellites, texts.satellites.short, {
        selectedId: selected?.kind === "satellite" ? selected.id : null,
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
  const starNameBoxes = [];
  for (const label of placeLabels(unselected, (text) => ctx.measureText(text).width, style.bodies.label.gap)) {
    ctx.fillText(label.text, label.x, label.y);
    starNameBoxes.push({ x: label.x, y: label.y - 8, w: ctx.measureText(label.text).width, h: 16 });
  }
  ctx.restore();

  // Deep-sky names under their shapes, where there is room (the selected one
  // gets its name in the selection)
  const deepSkyNameBoxes = drawDeepSkyNames(
    ctx,
    size,
    deepSkyHits.filter((hit) => !(selected?.kind === "deepsky" && selected.id === hit.id)),
    style.deepSky,
    starNameBoxes,
  );

  // Constellation names go where there is no bright star, planet or star name
  if (showConstellations) {
    // Planets' names are written to their right (see bodies.js)
    ctx.font = style.bodies.label.font;
    const nameWidth = (hit) =>
      hit.kind === "body" && layers.names ? style.bodies.label.gap + ctx.measureText(hit.name).width : 0;
    const objects = hits
      .filter((hit) => hit.kind === "body" || (hit.kind === "star" && hit.mag < 2.5))
      .map((hit) => {
        const { x, y, radius } = hit;
        return { x: x - radius - 2, y: y - radius - 2, w: 2 * radius + 4 + nameWidth(hit), h: 2 * radius + 4 };
      });
    drawConstellationNames(ctx, size, frame, scene.constellations, sky, style.constellations, {
      name: texts.constellationName,
      selectedId: selectedConstellation,
      isHidden: hidden,
      taken: [...objects, ...starNameBoxes, ...deepSkyNameBoxes],
    });
  }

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
  } else if (
    selected &&
    scene.selectedPosition &&
    hidden(scene.selectedPosition.altDeg, scene.selectedPosition.azDeg)
  ) {
    drawHiddenSelection(ctx, size, frame, sky, scene, style);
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

/**
 * The selected object is behind the ground or the landscape (found with
 * the search, or the time changed): where it is, drawn on top of the
 * landscape. A dashed ring and its name; for a constellation, its lines,
 * dashed.
 */
function drawHiddenSelection(ctx, size, frame, sky, scene, style) {
  const { selected, selectedPosition } = scene;
  if (selected.kind === "constellation") {
    const constellation = scene.constellations?.find((c) => c.id === selected.id);
    if (!constellation) return;
    const look = { ...style.constellations.line, ...style.constellations.selected.line, dash: [5, 5] };
    drawConstellationLines(ctx, size, frame, [constellation], sky, { ...style.constellations, line: look }, null);
    const center = frame.toScreen(selectedPosition.altDeg, selectedPosition.azDeg);
    if (center) drawLabel(ctx, size, center.x, center.y, null, style.selection, selectedPosition.name);
    return;
  }
  const point = frame.toScreen(selectedPosition.altDeg, selectedPosition.azDeg);
  const onScreen = point && point.x > 0 && point.y > 0 && point.x < size.width && point.y < size.height;
  if (!onScreen) return;
  drawSelection(ctx, size, { x: point.x, y: point.y, radius: 3 }, style.selection, selectedPosition.name, {
    hidden: true,
  });
}

/** Name shown next to the selection ring. */
function selectionLabel(hit, texts) {
  if (hit.name) return hit.name;
  return texts.selection.unnamedStar(texts.formatNumber(hit.mag, 1));
}
