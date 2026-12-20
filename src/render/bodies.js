/**
 * Draws the Sun, the Moon and the planets on the sky.
 * Positions come from src/astro/solarSystem.js.
 *
 * Planets are dots like the stars far away and, when zooming in,
 * turn into an (enlarged) disk with their belts, rings or dark regions; the
 * Moon shows its seas, and the Sun is lighter in the center. Everything is
 * turned as in the sky (src/astro/bodyOrientation.js) and drawn by
 * src/render/planetDisks.js.
 */

import { RADIUS_KM, bodyOrientation, diskDirections } from "../astro/bodyOrientation.js";
import { jupiterMoons } from "../astro/jupiterMoons.js";
import { toObserver } from "../astro/solarSystem.js";
import { drawJupiterMoons, placeMoons } from "./jupiterMoons.js";
import { SATURN_RINGS, diskAxes, drawPlanetDisk, drawPlanetDot, drawSunDisk, planetDiskRadius } from "./planetDisks.js";
import { radiusForAngle } from "./projection.js";
import { starRadius } from "./starStyle.js";
import { fillLabel } from "./labelHalo.js";

/** Apparent radius of the Sun and the Moon: about 0.27° (both ~0.5° wide). */
const DISK_RADIUS_DEG = 0.27;

/** From a dot to a disk: the disk fades in while it grows this many pixels past the dot. */
const DOT_TO_DISK_PX = 4;

/**
 * Smallest dot for a planet: Uranus (5.7) and Neptune (7.8) are fainter
 * than every star in the catalog, but they are always drawn.
 */
const MIN_PLANET_DOT_PX = 1.2;

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {Array<{id: string, altDeg: number, azDeg: number, mag: number}>} bodies
 * @param {object} style SKY_STYLE.bodies
 * @param {Record<string, string>} names display names from i18n
 * @param {object} [options]
 * @param {Date} [options.date] the moment shown: with it and `observer`, disks
 *   are drawn turned as in the sky; without them, only dots and plain disks
 * @param {{latDeg: number, lonDeg: number, heightM?: number}} [options.observer]
 * @param {number} [options.darkSky] 1 at night, 0 by day: how visible the
 *   Moon's earthshine is
 * @param {string | null} [options.selectedId] selected body: its name goes in the selection instead
 * @param {boolean} [options.showNames] write each body's name next to it
 * @param {boolean} [options.belowHorizon] also draw bodies below the horizon
 *   (when the landscape is hidden)
 * @param {(altDeg: number, azDeg: number) => boolean} [options.isHidden] true for
 *   a position behind the landscape
 * @param {Record<string, string>} [options.moonNames] names of Jupiter's moons
 * @param {string | null} [options.selectedMoonId] the selected moon of Jupiter
 * @param {Array<object> | null} [options.nameBoxes] gets the boxes where the names were written
 * @returns {import("../ui/sky/picking.js").Hit[]} where each body was drawn
 */
export function drawBodies(ctx, size, frame, bodies, style, names, options = {}) {
  const {
    date = null,
    observer = null,
    darkSky = 1,
    selectedId = null,
    showNames = true,
    belowHorizon = false,
    isHidden = null,
    moonNames = {},
    selectedMoonId = null,
    nameBoxes = null,
  } = options;
  const pxPerDeg = frame.scale * radiusForAngle(1);
  const realDiskRadius = frame.scale * radiusForAngle(DISK_RADIUS_DEG);
  const astroObserver = date && observer ? toObserver(observer) : null;
  const hits = [];
  const labels = [];
  ctx.save();

  for (const body of bodies) {
    const isDisk = body.id === "Sun" || body.id === "Moon";

    // Skip it once the whole disk or dot is below the horizon
    if (body.altDeg < -1 && !belowHorizon) continue;
    // Behind a building: hidden once its top edge (a disk's radius above its center) is covered
    if (isHidden && isHidden(body.altDeg + (isDisk ? 0.27 : 0), body.azDeg) && body.altDeg > 0) continue;
    const point = frame.toScreen(body.altDeg, body.azDeg);
    if (!point) continue;
    if (point.x < -60 || point.y < -60 || point.x > size.width + 60 || point.y > size.height + 60) {
      continue;
    }

    // How it is turned: only needed for a disk (cheap, but not free)
    const turned = (radius) => {
      if (!astroObserver || radius < 3) return null;
      const orientation = bodyOrientation(body.id, date);
      const axes = diskAxes(frame, diskDirections(orientation, date, astroObserver));
      return axes ? { orientation, axes } : null;
    };

    let radius;
    let moonsShown = false;
    if (body.id === "Sun") {
      radius = Math.max(realDiskRadius, style.minDiskRadius);
      drawSunDisk(ctx, point.x, point.y, radius, style.disk);
    } else if (body.id === "Moon") {
      radius = Math.max(realDiskRadius, style.minDiskRadius);
      const view = turned(radius);
      if (view) {
        // Earthshine: brighter around new Moon (the Earth, seen from the Moon, is then almost full)
        const earthshine = darkSky * (0.06 + 0.12 * (1 - body.phaseFraction));
        drawPlanetDisk(ctx, point.x, point.y, radius, view.orientation, view.axes, style.disk, { earthshine });
      } else {
        ctx.fillStyle = style.colors.Moon;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const planet = drawPlanet(ctx, point, body, pxPerDeg, style, turned);
      radius = planet.radius;
      // Jupiter's moons appear with its disk
      if (body.id === "Jupiter" && planet.diskShare > 0) {
        moonsShown = planet.diskShare > 0.5;
        const placed = placeMoons(
          point,
          planet.diskRadius,
          planet.view.axes,
          jupiterMoons(date, planet.view.orientation),
        );
        hits.push(
          ...drawJupiterMoons(ctx, placed, point, planet.diskRadius, style.moons, moonNames, {
            alpha: planet.diskShare,
            selectedId: selectedMoonId,
          }),
        );
      }
    }

    if (showNames && body.id !== selectedId) {
      // With its moons on both sides, Jupiter's name goes above its disk
      const above = body.id === "Jupiter" && moonsShown;
      labels.push({
        text: names[body.id],
        x: above ? point.x : point.x + radius + style.label.gap,
        y: above ? point.y - radius - style.label.gap - 2 : point.y,
        mag: body.mag,
        centered: above,
      });
    }

    hits.push({
      kind: "body",
      id: body.id,
      x: point.x,
      y: point.y,
      radius,
      mag: body.mag,
      name: names[body.id],
    });
  }

  if (labels.length) {
    const placed = drawBodyLabels(ctx, labels, style.label);
    nameBoxes?.push(...placed);
  }
  ctx.restore();
  return hits;
}

/** How far a name may move down or up to stay clear of another one. */
const LABEL_SHIFTS_PX = [0, 14, -14];
const LABEL_HEIGHT_PX = 14;

/**
 * Names to the right of each body. Two bodies can be close in the sky (Saturn
 * and Neptune were 3° apart in December 2026): the brighter one keeps its
 * place, the other one moves a line down or up, or is left out (it shows
 * again when zooming in).
 * @returns {Array<{x: number, y: number, w: number, h: number}>} where the names went
 */
function drawBodyLabels(ctx, labels, style) {
  ctx.font = style.font;
  ctx.fillStyle = style.color;
  ctx.textBaseline = "middle";
  const placed = [];
  for (const label of [...labels].sort((a, b) => a.mag - b.mag)) {
    const width = ctx.measureText(label.text).width;
    const left = label.centered ? label.x - width / 2 : label.x;
    for (const shift of LABEL_SHIFTS_PX) {
      const box = { x: left, y: label.y + shift - LABEL_HEIGHT_PX / 2, w: width, h: LABEL_HEIGHT_PX };
      const clear = placed.every(
        (other) =>
          box.x >= other.x + other.w ||
          other.x >= box.x + box.w ||
          box.y >= other.y + other.h ||
          other.y >= box.y + box.h,
      );
      if (!clear) continue;
      placed.push(box);
      fillLabel(ctx, label.text, left, label.y + shift, style.halo);
      break;
    }
  }
  return placed;
}

/**
 * A planet: a dot far away, then the dot fades into a disk as it grows.
 * @returns {{radius: number, diskRadius: number, diskShare: number, view: object | null}}
 *   radius: how far it reaches from its center (Saturn: its rings);
 *   diskShare: 0 (a dot) to 1 (a disk)
 */
function drawPlanet(ctx, point, body, pxPerDeg, style, turned) {
  const dotRadius = Math.max(starRadius(body.mag), MIN_PLANET_DOT_PX);
  const view = turned(planetDiskRadius(angRadiusArcsec(body), pxPerDeg));
  const diskRadius = view ? planetDiskRadius(view.orientation.angRadiusArcsec, pxPerDeg) : 0;
  const diskShare = Math.min(1, Math.max(0, (diskRadius - dotRadius * 0.9) / DOT_TO_DISK_PX));

  if (diskShare < 1)
    drawPlanetDot(ctx, point.x, point.y, body.mag, style.dots[body.id], 1 - diskShare, MIN_PLANET_DOT_PX);
  if (diskShare === 0) return { radius: dotRadius, diskRadius: 0, diskShare, view };

  const radius = Math.max(diskRadius, dotRadius);
  ctx.save();
  ctx.globalAlpha *= diskShare;
  drawPlanetDisk(ctx, point.x, point.y, radius, view.orientation, view.axes, style.disk);
  ctx.restore();
  return { radius: body.id === "Saturn" ? radius * SATURN_RINGS.aOuter : radius, diskRadius: radius, diskShare, view };
}

// Rough apparent radius (″) before computing the orientation, only to know
// whether it is worth it: equatorial radius / distance (1 au = 149 597 870.7 km)
function angRadiusArcsec(body) {
  if (!body.distAu) return 60; // unknown distance: compute it
  return (RADIUS_KM[body.id].equatorial / (body.distAu * 149597870.7)) * 206265;
}
