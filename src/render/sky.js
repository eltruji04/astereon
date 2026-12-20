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
import {
  constellationFade,
  drawSkyBackground,
  landscapeDaylight,
  mixGround,
  mixLandscape,
  nightFrom,
  starFade,
  starLimitMag,
} from "./skyColor.js";
import { starColor, starRadius } from "./starStyle.js";
import { starLabel } from "../ui/card/starText.js";
import { drawSkyPath } from "./skyPath.js";
import { anyReferenceLine, drawReferenceLabels, drawReferenceLines } from "./referenceLines.js";
import { addTrailStep, drawTrails, prepareTrails } from "./trails.js";
import { j2000Axes } from "../astro/milkyWay.js";
import { drawMilkyWay, milkyWayVisibility } from "./milkyWay.js";
import { cityGlowStrength, drawCityGlow } from "./cityGlow.js";
import { limitAt } from "../astro/lightPollution.js";
import { LABEL_HALO_MAX_SUN_ALT_DEG, fillLabel, withoutLabelHalos } from "./labelHalo.js";

/**
 * Layers when nothing else is said, in the order the layers panel lists
 * them: every kind of object shown; the lines that teach hidden.
 */
export const ALL_LAYERS = {
  names: true,
  planets: true,
  stars: true,
  milkyWay: true,
  constellations: true,
  deepsky: true,
  satellites: true,
  // The celestial equator, the ecliptic, the meridian and the altitude and azimuth grid
  equator: false,
  ecliptic: false,
  meridian: false,
  altAzGrid: false,
  landscape: true,
  // Not a layer of objects: the sky's color by the Sun's altitude
  skyColor: true,
  // The sky as the city's lights leave it (off: the sky of a dark place)
  city: false,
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
 * @param {Array} [scene.constellations] from constellations.json; none until it loads
 * @param {Array} [scene.deepSky] from deepsky.json: galaxies, clusters and nebulae
 * @param {{map: object, dust: object} | null} [scene.milkyWay] the Milky Way's map and star
 *   dust (see src/services/milkyWay.js); none until it loads
 * @param {{skyMag: number, limitMag: number} | null} [scene.city] the city's sky at the
 *   place (citySky in src/astro/lightPollution.js), used with the `city` layer; none until it loads
 * @param {Array<{id: string, record: object}>} [scene.satellites] the ISS, Tiangong and Hubble,
 *   ready for SGP4 (see src/astro/satellites.js)
 * @param {{skyline: {stepDeg: number, altDeg: number[]}, panorama: HTMLCanvasElement | null,
 *   horizonAltDeg?: number} | null} [scene.landscape] the 3D landscape: its panorama is drawn on
 *   the horizon, and whatever is behind its skyline is hidden, like in the real sky; seen from
 *   high up, the horizon line goes lower, at horizonAltDeg
 * @param {{points: Array, hours: Array} | null} [scene.path] an object's path during
 *   the night (see src/render/skyPath.js), drawn under the ground and the landscape
 * @param {object | null} [scene.trails] star trails while the night plays (see
 *   src/render/trails.js); with `recording`, this frame adds a step to them
 * @param {boolean} [scene.overCamera] drawn over the phone's camera, so the
 *   background and the ground stay transparent (the camera shows the real ones); the
 *   horizon is a dashed line, and what is below it stays hidden with the landscape layer on
 * @param {{names: boolean, planets: boolean, stars: boolean, milkyWay: boolean, constellations: boolean, deepsky: boolean,
 *   satellites: boolean, equator: boolean, ecliptic: boolean, meridian: boolean, altAzGrid: boolean,
 *   landscape: boolean, skyColor: boolean}} [scene.layers]
 *   what to show; by default every kind of object, without the
 *   teaching lines (see ALL_LAYERS). Without the landscape,
 *   objects below the horizon are drawn too. With `skyColor` the
 *   sky takes its color from the Sun's altitude and only the objects bright
 *   enough for that sky are drawn (night mode's style has no day colors:
 *   its sky stays black)
 * @returns {import("../ui/sky/picking.js").Hit[]} where each object was drawn, for taps
 */
export function drawSky(ctx, size, scene) {
  const { stars, bodies, date, observer, view, texts, selected = null } = scene;
  const layers = { ...ALL_LAYERS, ...scene.layers };
  // With the landscape layer on, objects behind the ground or a building are hidden
  const landscape = layers.landscape ? (scene.landscape ?? null) : null;
  const hidden = (altDeg, azDeg) => layers.landscape && altDeg < skylineAltDeg(landscape?.skyline, azDeg);
  const sky = createSkyContext(date, observer);
  const frame = fitView(size, view);
  const hits = [];

  // The sky's color by the Sun's altitude: with the Sun up or in
  // twilight, a lighter sky where fainter objects fade away
  const { daySky, limitMag, city, cityLimitMag } = skyLimits({
    bodies,
    style: scene.style,
    layers,
    city: scene.city,
    overCamera: scene.overCamera,
  });
  // Names get a dark edge only on a dark sky (on a light one it looks like an outline)
  const style = daySky && daySky.altDeg > LABEL_HALO_MAX_SUN_ALT_DEG ? withoutLabelHalos(scene.style) : scene.style;
  if (scene.overCamera) {
    ctx.clearRect(0, 0, size.width, size.height);
    // Over a light picture (by day, or the city's glow) names and lines need a dark edge
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
    ctx.shadowBlur = 3;
  } else if (daySky) {
    drawSkyBackground(ctx, size, frame, daySky, style.daylight);
  } else {
    ctx.fillStyle = style.background;
    ctx.fillRect(0, 0, size.width, size.height);
  }
  // Stars use the city's limit at their own altitude (lower near the horizon)
  const starLimitAt = (altDeg) => (city ? Math.min(limitMag, limitAt(city.limitMag, altDeg)) : limitMag);
  // Its haze, stronger the brighter the sky; it comes out as
  // the twilight ends (fully once stars of magnitude 5 show)
  if (city) {
    const twilight = Math.min(1, Math.max(0, (limitMag - 3) / 2));
    drawCityGlow(ctx, size, frame, cityGlowStrength(city.skyMag) * twilight, style.cityGlow);
  }
  // The Milky Way, behind everything else; not over the camera,
  // which shows the real one
  if (layers.milkyWay && scene.milkyWay && !scene.overCamera) {
    const moon = bodies.find((body) => body.id === "Moon") ?? null;
    const visibility = milkyWayVisibility(cityLimitMag, moon);
    if (visibility > 0) {
      drawMilkyWay(ctx, size, frame, scene.milkyWay, j2000Axes(date, observer), style.milkyWay, visibility);
    }
  }
  const isSelected = (kind, id) => selected?.kind === kind && selected.id === id;
  // Galaxies, clusters and nebulae are faint patches: they need a darker
  // sky than stars of the same magnitude (fully shown from magnitude 5.5 on)
  const deepSkyAlpha = Math.min(1, Math.max(0, (cityLimitMag - 4) / 1.5));
  const landscapeDay = daySky ? landscapeDaylight(daySky.altDeg) : 0;
  const horizonStyle =
    landscapeDay > 0
      ? mixGround(style.horizon, mixLandscape(style.landscape, style.daylight.landscape, landscapeDay))
      : style.horizon;

  // Constellation lines go under the stars; the ground drawn later covers
  // whatever part is below the horizon
  const showConstellations = layers.constellations && scene.constellations?.length > 0;
  const selectedConstellation = selected?.kind === "constellation" ? selected.id : null;
  // By day and in twilight they fade out with their stars; one chosen in the
  // search is always drawn, fully (like any selected object)
  const constellationAlpha = constellationFade(cityLimitMag);
  const withConstellationFade = (draw) => {
    if (constellationAlpha >= 1) {
      draw(scene.constellations);
      return;
    }
    if (constellationAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = constellationAlpha;
      draw(scene.constellations.filter((constellation) => constellation.id !== selectedConstellation));
      ctx.restore();
    }
    const chosen = scene.constellations.filter((constellation) => constellation.id === selectedConstellation);
    if (chosen.length) draw(chosen);
  };
  if (showConstellations) {
    withConstellationFade((list) =>
      drawConstellationLines(ctx, size, frame, list, sky, style.constellations, selectedConstellation),
    );
  }

  // The equator, the ecliptic, the meridian and the grid, under
  // the stars too (by day as well: they are guides, not things to see)
  const referenceLines = anyReferenceLine(layers)
    ? drawReferenceLines(
        ctx,
        size,
        frame,
        { date, observer, layers, isHidden: hidden, fovDeg: view.fovDeg },
        style.referenceLines,
      )
    : null;

  // Galaxies, clusters and nebulae are patches of sky: under the stars too
  // (by day only the selected one, if any)
  const deepSkyShown =
    layers.deepsky && scene.deepSky?.length
      ? scene.deepSky.filter((object) => deepSkyAlpha > 0 || isSelected("deepsky", object.id))
      : [];
  ctx.save();
  ctx.globalAlpha = deepSkyAlpha > 0 ? deepSkyAlpha : 1; // by day, only the selected one, fully
  const deepSkyHits = deepSkyShown.length
    ? drawDeepSky(ctx, size, frame, deepSkyShown, sky, style.deepSky, { pick: texts.pick, isHidden: hidden })
    : [];
  ctx.restore();
  hits.push(...deepSkyHits);

  const starLabels = [];
  // Where the bright stars and the planets are, for the trails
  const trails = scene.trails ?? null;
  const trailPoints = [];
  const trailWidth = (radius) => Math.min(style.trails.maxWidth, Math.max(style.trails.minWidth, radius * 0.9));
  for (const star of layers.stars ? stars : []) {
    const { altDeg, azDeg } = starToHorizontal(star, sky);
    if (hidden(altDeg, azDeg)) continue; // behind the ground or the landscape
    // Too faint for this sky, unless it is the selected one
    // (and for the city's sky at its altitude)
    const fade = isSelected("star", star.id) ? 1 : starFade(star.mag, starLimitAt(altDeg));
    if (fade <= 0) continue;

    const point = frame.toScreen(altDeg, azDeg);
    if (!point) continue;
    const radius = starRadius(star.mag, style.star.sizes);
    const reach = radius * (style.star.halo ? 4 : 1);
    if (point.x < -reach || point.y < -reach || point.x > size.width + reach || point.y > size.height + reach) {
      continue; // off screen
    }

    // Night mode gives every star the same red; otherwise, its real tint
    const color = style.star.color ?? starColor(star.colorIndex, style.star.saturation);
    ctx.globalAlpha = fade;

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
    ctx.globalAlpha = 1;

    if (trails?.recording && star.mag < style.trails.maxMag && fade > 0.5) {
      trailPoints.push({ key: star.id, x: point.x, y: point.y, width: trailWidth(radius), color });
    }

    if (layers.names && star.name && star.mag < style.starNames.maxMag && fade > 0.5) {
      starLabels.push({ x: point.x, y: point.y, radius, id: star.id, text: texts.pick(star.name) });
    }

    hits.push({
      kind: "star",
      id: star.id,
      x: point.x,
      y: point.y,
      radius,
      mag: star.mag,
      // A star without a proper name goes by its catalog name ("β Hyi")
      name: starLabel(star, texts),
    });
  }

  const selectedBodyId = selected?.kind === "body" ? selected.id : null;
  const planetNameBoxes = []; // where the planets' names went, for the marks drawn later
  if (layers.planets) {
    hits.push(
      ...drawBodies(
        ctx,
        size,
        frame,
        bodies.filter(
          // The Sun and the Moon always; planets once the sky is dark enough for them
          (body) =>
            body.id === "Sun" ||
            body.id === "Moon" ||
            body.mag < cityLimitMag ||
            isSelected("body", body.id) ||
            (body.id === "Jupiter" && selected?.kind === "moon"),
        ),
        style.bodies,
        texts.bodies,
        {
          date,
          observer,
          // The Moon's earthshine shows only in a dark sky (fully from magnitude 4 on)
          darkSky: Math.min(1, Math.max(0, (limitMag - 1) / 3)),
          selectedId: selectedBodyId,
          showNames: layers.names,
          belowHorizon: !layers.landscape,
          isHidden: hidden,
          moonNames: texts.jupiterMoons,
          selectedMoonId: selected?.kind === "moon" ? selected.id : null,
          nameBoxes: planetNameBoxes,
        },
      ),
    );
  }

  // The trails (under the names, the ground and the landscape) and the chosen object's path
  if (trails) {
    const ratio = ctx.getTransform().a;
    const key = [
      view.azDeg,
      view.altDeg,
      view.fovDeg,
      size.width,
      size.height,
      style.background,
      observer.latDeg,
      observer.lonDeg,
      layers.stars,
      layers.planets,
    ].join("|");
    prepareTrails(trails, key, date, Math.round(size.width * ratio), Math.round(size.height * ratio));
    if (trails.recording) {
      for (const hit of hits) {
        if (hit.kind !== "body" || hit.id === "Sun") continue;
        const color = style.bodies.dots?.[hit.id] ?? style.bodies.colors[hit.id];
        trailPoints.push({ key: hit.id, x: hit.x, y: hit.y, width: trailWidth(hit.radius), color });
      }
      addTrailStep(trails, trailPoints, date, ratio, style.trails, size.width * 0.2);
    }
    drawTrails(ctx, size, trails);
  }
  if (scene.path) drawSkyPath(ctx, frame, scene.path, date, style.path);

  // Satellites go over everything else in the sky: they are much closer
  if (layers.satellites && scene.satellites?.length) {
    hits.push(
      ...drawSatellites(
        ctx,
        size,
        frame,
        satellitesAt(scene.satellites, date, observer),
        style.satellites,
        texts.satellites.short,
        {
          selectedId: selected?.kind === "satellite" ? selected.id : null,
          showNames: layers.names,
          belowHorizon: !layers.landscape,
          isHidden: hidden,
        },
      ),
    );
  }

  // Names of the brightest stars (the selected one gets its name in the selection)
  ctx.save();
  ctx.font = style.bodies.label.font;
  ctx.fillStyle = style.starNames.color;
  ctx.textBaseline = "middle";
  const unselected = starLabels.filter((l) => !(selected?.kind === "star" && selected.id === l.id));
  const starNameBoxes = [];
  // They also keep away from the planets' names (Antares next to Mars)
  const bodyNameBoxes = layers.names
    ? hits
        .filter((hit) => hit.kind === "body" && hit.name)
        .map((hit) => ({
          x: hit.x - hit.radius - 2,
          y: hit.y - 9,
          w: 2 * hit.radius + 4 + style.bodies.label.gap + ctx.measureText(hit.name).width,
          h: 18,
        }))
    : [];
  for (const label of placeLabels(
    unselected,
    (text) => ctx.measureText(text).width,
    style.bodies.label.gap,
    bodyNameBoxes,
  )) {
    fillLabel(ctx, label.text, label.x, label.y, style.bodies.label.halo);
    starNameBoxes.push({ x: label.x, y: label.y - 8, w: ctx.measureText(label.text).width, h: 16 });
  }
  ctx.restore();

  // Deep-sky names under their shapes, where there is room (the selected one
  // gets its name in the selection)
  ctx.save();
  ctx.globalAlpha = deepSkyAlpha > 0 ? deepSkyAlpha : 1; // by day, only the selected one, fully
  const deepSkyNameBoxes = drawDeepSkyNames(
    ctx,
    size,
    deepSkyHits.filter((hit) => deepSkyAlpha > 0 && !isSelected("deepsky", hit.id)),
    style.deepSky,
    starNameBoxes,
  );
  ctx.restore();

  // Constellation names go where there is no bright star, planet or star name
  // (the round chart of a special date leaves them out: scene.constellationNames false)
  if (showConstellations && scene.constellationNames !== false) {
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
    withConstellationFade((list) =>
      drawConstellationNames(ctx, size, frame, list, sky, style.constellations, {
        name: texts.constellationName,
        selectedId: selectedConstellation,
        isHidden: hidden,
        taken: [...objects, ...starNameBoxes, ...deepSkyNameBoxes],
      }),
    );
  }

  // The lines' names, the grid's degrees and the marks, where nothing else is written
  if (referenceLines) {
    ctx.font = style.bodies.label.font;
    const bodyBoxes = hits
      .filter((hit) => hit.kind === "body" || (hit.kind === "star" && hit.mag < 1.5))
      .map(({ x, y, radius }) => ({ x: x - radius - 2, y: y - radius - 2, w: 2 * radius + 4, h: 2 * radius + 4 }));
    drawReferenceLabels(ctx, size, frame, referenceLines, style.referenceLines, texts.referenceLines, {
      isHidden: hidden,
      view,
      taken: [...bodyBoxes, ...planetNameBoxes, ...starNameBoxes, ...deepSkyNameBoxes],
    });
  }
  if (scene.overCamera) {
    drawHorizonLine(ctx, frame, style.horizon);
  } else if (layers.landscape) {
    drawGround(ctx, size, frame, horizonStyle, landscape?.horizonAltDeg ?? 0);
    if (landscape?.panorama) drawPanorama(ctx, size, frame, landscape.panorama);
  } else {
    drawHorizonLine(ctx, frame, style.horizon);
  }
  drawCardinals(ctx, size, frame, texts.cardinals, style.cardinals);

  const selectedHit = selected && hits.find((hit) => hit.kind === selected.kind && hit.id === selected.id);
  if (selectedHit) {
    drawSelection(ctx, size, selectedHit, style.selection, selectionLabel(selectedHit, texts));
  } else if (
    selected &&
    scene.selectedPosition &&
    // A tour's point in the sky (the celestial pole) has nothing drawn there: a dashed ring marks it
    (selected.kind === "point" || hidden(scene.selectedPosition.altDeg, scene.selectedPosition.azDeg))
  ) {
    drawHiddenSelection(ctx, size, frame, sky, scene, style);
  }
  if (scene.overCamera) ctx.restore(); // the dark edge

  return hits;
}

/**
 * How faint something can be and still be seen in this sky.
 *
 * - The sky's color: with the Sun up or in twilight (and the `skyColor`
 *   layer on), only what is brighter than `limitMag` shows.
 * - The city's sky: its lights hide what is fainter than the limit of
 *   the place; the twilight's limit still applies if it is lower. Over the
 *   camera the real sky shows all that by itself.
 *
 * @param {object} scene
 * @param {Array} scene.bodies the Sun, Moon and planets
 * @param {object} scene.style colors (only `daylight` is read)
 * @param {object} scene.layers which layers are on (`skyColor`, `city`)
 * @param {{limitMag: number} | null} [scene.city] the city's sky at the place
 * @param {boolean} [scene.overCamera]
 * @returns {{daySky: object | null, limitMag: number, city: object | null, cityLimitMag: number}}
 *   daySky: the Sun, if it brightens the sky; limitMag: the twilight's limit
 *   (Infinity at night); city: the city's sky if it applies; cityLimitMag:
 *   the lower of both, at the zenith
 */
export function skyLimits({ bodies, style, layers, city = null, overCamera = false }) {
  const sun = layers.skyColor && style.daylight ? bodies.find((body) => body.id === "Sun") : null;
  const daySky = sun && sun.altDeg > nightFrom(style.daylight.keys) ? sun : null;
  const limitMag = daySky ? starLimitMag(daySky.altDeg) : Infinity;
  const cityShown = layers.city && city && !overCamera ? city : null;
  const cityLimitMag = cityShown ? Math.min(limitMag, cityShown.limitMag) : limitMag;
  return { daySky, limitMag, city: cityShown, cityLimitMag };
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
 * @param {Array<{x: number, y: number, w: number, h: number}>} [blocked] places taken
 *   beforehand, like the planets' names
 * @returns {Array<{x: number, y: number, text: string}>} left end of each name to draw
 */
export function placeLabels(labels, measure, gap, blocked = []) {
  const HEIGHT = 14;
  const taken = labels.map((l) => box(l.x - l.radius - 2, l.y - l.radius - 2, 2 * l.radius + 4, 2 * l.radius + 4));
  taken.push(...blocked);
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
