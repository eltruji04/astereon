/**
 * The Sun, the Moon and the planets up close, with soft shading:
 * Jupiter's belts and Great Red Spot, Saturn's rings, Mars's dark regions
 * and polar caps, the Moon's seas, and every phase, all turned the way they
 * are in the sky (see src/astro/bodyOrientation.js). Edges are shaded
 * (limb darkening) and the line between day and night is soft.
 *
 * The real planets are tiny: Jupiter is ~45″ wide, less than a pixel even
 * at the deepest zoom. So far away they are dots like the stars, and when
 * zooming in they grow into an enlarged disk (planetDiskRadius). The Sun
 * and the Moon keep their real size.
 */

import { onDisk, surfacePoint } from "../astro/bodyOrientation.js";
import { starRadius } from "./starStyle.js";

const TAU = Math.PI * 2;

/** Saturn's rings, in equatorial radii: C ring, B ring, Cassini division, A ring. */
export const SATURN_RINGS = { cInner: 1.239, bInner: 1.527, bOuter: 1.951, aInner: 2.027, aOuter: 2.269 };

// Jupiter's belts and zones [from lat, to lat, color key] (planetographic
// latitudes, simplified from the usual nomenclature of its bands)
const JUPITER_BANDS = [
  [90, 45, "pole"],
  [45, 36, "belt"],
  [36, 31, "zone"],
  [31, 24, "belt"],
  [24, 17, "zone"],
  [17, 7, "beltDark"], // North Equatorial Belt
  [7, -7, "zone"],
  [-7, -20, "beltDark"], // South Equatorial Belt
  [-20, -27, "zone"], // the Great Red Spot sits here
  [-27, -33, "belt"],
  [-33, -40, "zone"],
  [-40, -46, "belt"],
  [-46, -90, "pole"],
];

const SATURN_BANDS = [
  [90, 60, "pole"],
  [60, 40, "zone"],
  [40, 22, "belt"],
  [22, -22, "zone"],
  [-22, -40, "belt"],
  [-40, -60, "zone"],
  [-60, -90, "pole"],
];

// The Great Red Spot: ~22° S. Its longitude drifts month by month and is
// not computed here: it is drawn a little to the left of the disk's center
const RED_SPOT = { latDeg: -22, offsetLonDeg: -25, halfWidthDeg: 10, halfHeightDeg: 5.5 };

// Lunar seas and two bright craters: [lat, east lon, width km, height km].
// Centers and sizes from the IAU Gazetteer of Planetary Nomenclature
// (planetarynames.wr.usgs.gov); shapes simplified to ellipses, and the large
// Oceanus Procellarum and Mare Frigoris split into a few pieces
const MOON_RADIUS_KM = 1737.4;
const MOON_SEAS = [
  [25, -55, 1100, 1300], // Oceanus Procellarum
  [5, -52, 800, 900],
  [40, -45, 600, 600],
  [-8, -40, 500, 500],
  [32.8, -15.6, 1150, 1050], // Mare Imbrium
  [28, 17.5, 707, 707], // Mare Serenitatis
  [8.5, 31.4, 873, 800], // Mare Tranquillitatis
  [17, 59.1, 620, 480], // Mare Crisium
  [-7.8, 51.3, 600, 850], // Mare Fecunditatis
  [-15.2, 35.5, 340, 340], // Mare Nectaris
  [-21.3, -16.6, 715, 650], // Mare Nubium
  [-24.4, -38.6, 390, 390], // Mare Humorum
  [56, -25, 600, 250], // Mare Frigoris
  [57, 5, 500, 220],
  [55, 30, 400, 200],
  [13.3, 3.6, 245, 245], // Mare Vaporum
  [-10, -23.1, 376, 376], // Mare Cognitum
  [7.5, -30.9, 513, 450], // Mare Insularum
  [1.3, 87.5, 373, 373], // Mare Smythii
  [13.3, 86.1, 420, 420], // Mare Marginis
];
const MOON_CRATERS = [
  [-43.3, -11.2, 120, 120], // Tycho (drawn larger: its bright rays)
  [9.6, -20.1, 93, 93], // Copernicus
];

// Mars: dark regions and Hellas [lat, east lon, half width °, half height °]
// (classical albedo features, simplified)
const MARS_DARK = [
  [10, 70, 14, 22], // Syrtis Major
  [-4, 2, 16, 6], // Sinus Meridiani
  [-8, 25, 20, 6], // Sinus Sabaeus
  [-24, 320, 24, 10], // Mare Erythraeum
  [46, 330, 18, 12], // Mare Acidalium
  [-18, 105, 18, 9], // Mare Tyrrhenum
  [-22, 145, 22, 8], // Mare Cimmerium
  [-30, 210, 22, 8], // Mare Sirenum
  [-26, 275, 8, 6], // Solis Lacus
  [46, 115, 18, 10], // Utopia
];
const MARS_HELLAS = [-42.4, 70.5, 16, 12];
const MARS_CAP_DEG = 14; // polar caps (their real size changes with the seasons)

/**
 * Radius of a planet's enlarged disk, in CSS pixels: 0 far away, and from
 * about 10° of field on the phone a disk that grows with the zoom. Sizes keep
 * the real order (Jupiter > Venus > Saturn > Mars > the rest), compressed
 * (power 0.6) and never under 8 px at the deepest zoom, so that the small
 * ones still show something.
 *
 * @param {number} angRadiusArcsec real apparent radius
 * @param {number} pxPerDeg pixels per degree at the screen's center
 */
export function planetDiskRadius(angRadiusArcsec, pxPerDeg) {
  // 75 px per degree: the phone (375 px wide) at the deepest zoom (5°)
  const zoom = Math.min(1.4, Math.max(0, (pxPerDeg - 8) / (75 - 8)));
  // At least 8 px at the deepest zoom, so the smallest (Mercury, Uranus,
  // Neptune: 1″ to 3″) still look like disks
  return zoom * Math.max(8, 22 * (angRadiusArcsec / 22) ** 0.6);
}

/**
 * Which way the disk's x and y axes point on the screen (unit vectors), from
 * diskDirections() in src/astro/bodyOrientation.js.
 *
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {ReturnType<import("../astro/bodyOrientation.js").diskDirections>} directions
 * @returns {{x: {x: number, y: number}, y: {x: number, y: number}} | null}
 */
export function diskAxes(frame, directions) {
  const c = frame.toScreen(directions.center.altDeg, directions.center.azDeg);
  const a = frame.toScreen(directions.xAxis.altDeg, directions.xAxis.azDeg);
  const b = frame.toScreen(directions.yAxis.altDeg, directions.yAxis.azDeg);
  if (!c || !a || !b) return null;
  const towards = (p) => {
    const length = Math.hypot(p.x - c.x, p.y - c.y);
    return length > 0 ? { x: (p.x - c.x) / length, y: (p.y - c.y) / length } : null;
  };
  const x = towards(a);
  const y = towards(b);
  return x && y ? { x, y } : null;
}

/** Far away: a dot like a star, with the planet's tint and the same soft glow. */
export function drawPlanetDot(ctx, x, y, mag, color, alpha = 1, minRadius = 0) {
  const radius = Math.max(starRadius(mag), minRadius);
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (mag < 1.5) {
    const reach = radius * 4;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, reach);
    glow.addColorStop(0, withAlpha(color, 0.35));
    glow.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.restore();
  return radius;
}

/** "rgb(r, g, b)" -> "rgba(r, g, b, alpha)". */
function withAlpha(rgb, alpha) {
  return rgb.replace("rgb(", "rgba(").replace(")", `, ${alpha})`);
}

/**
 * The Sun: lighter in the center and more orange at the edge (limb
 * darkening, as the real one), with a glow around it.
 *
 * @param {object} palette SKY_STYLE.bodies.disk
 */
export function drawSunDisk(ctx, x, y, r, palette) {
  const { glow, disk } = palette.Sun;
  ctx.save();
  const wide = ctx.createRadialGradient(x, y, r, x, y, r * 6);
  wide.addColorStop(0, glow[0]);
  wide.addColorStop(1, glow[2]);
  ctx.fillStyle = wide;
  ctx.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
  const near = ctx.createRadialGradient(x, y, r, x, y, r * 1.8);
  near.addColorStop(0, glow[1]);
  near.addColorStop(1, glow[2]);
  ctx.fillStyle = near;
  ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);

  const fill = ctx.createRadialGradient(x, y, 0, x, y, r);
  disk.forEach(([offset, color]) => fill.addColorStop(offset, color));
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * The Moon or a planet up close.
 *
 * The globe is painted on a small canvas of its own (its whole face, then
 * the night side erased, softly, leaving `earthshine` of it), so the night
 * side lets the sky show through: dark at night, blue by day.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} r radius in CSS pixels
 * @param {import("../astro/bodyOrientation.js").BodyOrientation} orientation
 * @param {{x: {x: number, y: number}, y: {x: number, y: number}}} axes from diskAxes()
 * @param {object} palette SKY_STYLE.bodies.disk
 * @param {{earthshine?: number}} [options] how much of the night side still
 *   shows (the Moon's earthshine), 0 to 1
 */
export function drawPlanetDisk(ctx, x, y, r, orientation, axes, palette, { earthshine = 0 } = {}) {
  const isSaturn = orientation.id === "Saturn";
  const toDisk = (target) => {
    target.translate(x, y);
    target.transform(axes.x.x, axes.x.y, axes.y.x, axes.y.y, 0, 0);
    target.scale(r, r);
  };

  if (isSaturn) {
    ctx.save();
    toDisk(ctx);
    drawRings(ctx, orientation, r, palette.Saturn, false);
    ctx.restore();
  }

  // The globe, on its own canvas: CSS pixels × the screen's pixel ratio
  const m = ctx.getTransform();
  const pixelRatio = Math.hypot(m.a, m.b) || 1;
  const half = r + 2;
  const sizePx = Math.ceil(half * 2 * pixelRatio);
  const globe = scratchCanvas(sizePx);
  const g = globe.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, sizePx, sizePx);
  g.globalCompositeOperation = "source-over";
  g.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  g.translate(half - x, half - y); // so toDisk() can use screen coordinates
  toDisk(g);
  g.save();
  g.beginPath();
  g.ellipse(0, 0, 1, orientation.outlineRatio, 0, 0, TAU);
  g.clip();
  paintSurface(g, orientation, palette);
  limbDarkening(g, orientation.id === "Moon" ? 0.18 : 0.4);
  g.restore();
  eraseNightSide(g, orientation, Math.max(0.02, earthshine));
  ctx.drawImage(globe, 0, 0, sizePx, sizePx, x - half, y - half, half * 2, half * 2);

  if (isSaturn) {
    ctx.save();
    toDisk(ctx);
    drawRings(ctx, orientation, r, palette.Saturn, true);
    ctx.restore();
  }
}

let scratch = null;
function scratchCanvas(sizePx) {
  if (!scratch) scratch = document.createElement("canvas");
  if (scratch.width < sizePx || scratch.height < sizePx) {
    scratch.width = Math.max(sizePx, scratch.width);
    scratch.height = Math.max(sizePx, scratch.height);
  }
  return scratch;
}

/** Path around a patch of the surface: an ellipse on the sphere, foreshortened. */
function patchPath(ctx, o, latDeg, lonDeg, halfWidthDeg, halfHeightDeg) {
  const center = surfacePoint(o, latDeg, lonDeg);
  const east = unit(cross(o.north, center));
  if (!east) return false;
  const north = cross(center, east);
  const tx = Math.tan((halfWidthDeg * Math.PI) / 180);
  const ty = Math.tan((halfHeightDeg * Math.PI) / 180);
  const yScale = o.flattening;
  let visible = false;
  ctx.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const t = (i / 24) * TAU;
    const p = unit(center.map((v, k) => v + tx * Math.cos(t) * east[k] + ty * Math.sin(t) * north[k]));
    let { x, y, z } = onDisk(o, p);
    if (z > 0) visible = true;
    else {
      // On the far side: pinned to the edge of the disk
      const length = Math.hypot(x, y) || 1;
      x /= length;
      y /= length;
    }
    if (i === 0) ctx.moveTo(x, y * yScale);
    else ctx.lineTo(x, y * yScale);
  }
  ctx.closePath();
  return visible;
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function unit(v) {
  const length = Math.hypot(...v);
  return length < 1e-9 ? null : v.map((value) => value / length);
}

/** A soft patch: a faint, slightly bigger copy under it blurs its edge. */
function softPatch(ctx, o, [lat, lon, w, h], color, haloColor) {
  if (patchPath(ctx, o, lat, lon, w * 1.18, h * 1.18)) {
    ctx.fillStyle = haloColor;
    ctx.fill();
  }
  if (patchPath(ctx, o, lat, lon, w, h)) {
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function paintSurface(ctx, o, palette) {
  const colors = palette[o.id];
  if (o.id === "Jupiter" || o.id === "Saturn") {
    paintBands(ctx, o, o.id === "Jupiter" ? JUPITER_BANDS : SATURN_BANDS, colors);
    if (o.id === "Jupiter") {
      const s = RED_SPOT;
      softPatch(
        ctx,
        o,
        [s.latDeg, o.subLonDeg + s.offsetLonDeg, s.halfWidthDeg, s.halfHeightDeg],
        colors.spot,
        colors.spotHalo,
      );
    }
    return;
  }
  ctx.fillStyle = colors.base;
  ctx.fillRect(-1.1, -1.1, 2.2, 2.2);
  if (o.id === "Moon") {
    const toDeg = (km) => (km / 2 / MOON_RADIUS_KM) * (180 / Math.PI);
    const inDeg = ([lat, lon, w, h]) => [lat, lon, toDeg(w), toDeg(h)];
    for (const sea of MOON_SEAS) softPatch(ctx, o, inDeg(sea), colors.sea, colors.seaHalo);
    for (const crater of MOON_CRATERS) softPatch(ctx, o, inDeg(crater), colors.crater, colors.craterHalo);
  } else if (o.id === "Mars") {
    for (const region of MARS_DARK) softPatch(ctx, o, region, colors.dark, colors.darkHalo);
    softPatch(ctx, o, MARS_HELLAS, colors.bright, colors.brightHalo);
    for (const lat of [90, -90]) softPatch(ctx, o, [lat, 0, MARS_CAP_DEG, MARS_CAP_DEG], colors.cap, colors.capHalo);
  }
}

/** Belts and zones as a smooth vertical gradient, along the planet's equator. */
function paintBands(ctx, o, bands, colors) {
  const tilt = Math.cos((o.subLatDeg * Math.PI) / 180) * o.flattening;
  const offset = (lat) => Math.min(1, Math.max(0, (1 - Math.sin((lat * Math.PI) / 180) * tilt) / 2));
  const gradient = ctx.createLinearGradient(0, -1, 0, 1);
  for (const [from, to, key] of bands) gradient.addColorStop((offset(from) + offset(to)) / 2, colors[key]);
  ctx.fillStyle = gradient;
  ctx.fillRect(-1.1, -1.1, 2.2, 2.2);
}

/** The edges of a planet look darker: we see them through more atmosphere, at a slant. */
function limbDarkening(ctx, strength) {
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
  gradient.addColorStop(0.65, `rgba(0, 0, 0, ${strength * 0.15})`);
  gradient.addColorStop(1, `rgba(0, 0, 0, ${strength})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(-1.1, -1.1, 2.2, 2.2);
}

/**
 * Lit part of a unit disk, with x towards the Sun (see moonPhase.js): the
 * half facing the Sun, then back along the terminator, an ellipse of
 * semi-axis |1 − 2k|.
 */
function litPath(ctx, litFraction) {
  ctx.moveTo(0, -1);
  ctx.arc(0, 0, 1, -Math.PI / 2, Math.PI / 2, false);
  ctx.ellipse(0, 0, Math.abs(1 - 2 * litFraction), 1, 0, Math.PI / 2, -Math.PI / 2, litFraction < 0.5);
  ctx.closePath();
}

/**
 * Erases the night side, leaving `keep` of it. Five passes with the
 * terminator a little moved each time make its edge soft: a point on the
 * night side is erased five times, one near the terminator fewer.
 */
function eraseNightSide(ctx, o, keep) {
  const k = o.litFraction;
  if (k > 0.995) return;
  const sun = onDisk(o, o.towardsSun);
  const steps = [-0.05, -0.025, 0, 0.025, 0.05];
  const alpha = 1 - keep ** (1 / steps.length);
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.rotate(Math.atan2(sun.y, sun.x));
  for (const step of steps) {
    ctx.beginPath();
    ctx.arc(0, 0, 1.05, 0, TAU);
    litPath(ctx, Math.min(1, Math.max(0, k + step)));
    ctx.fill("evenodd");
  }
  ctx.restore();
}

/**
 * Half of Saturn's rings: the far half goes behind the globe, the near half
 * in front. Seeing their north face (subLat > 0), the near half is the
 * south one (y > 0); with the south face, the other way round.
 */
function drawRings(ctx, o, r, colors, front) {
  const sinB = Math.sin((o.subLatDeg * Math.PI) / 180);
  const squash = Math.max(Math.abs(sinB), 0.9 / (r * SATURN_RINGS.aOuter)); // at least ~1 px thick
  const nearIsBottom = sinB >= 0;
  const [from, to] = front === nearIsBottom ? [0, Math.PI] : [Math.PI, TAU];
  const ring = (inner, outer, color) => {
    ctx.beginPath();
    ctx.ellipse(0, 0, outer, outer * squash, 0, from, to, false);
    ctx.ellipse(0, 0, inner, inner * squash, 0, to, from, true);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  const R = SATURN_RINGS;
  ring(R.cInner, R.bInner, colors.ringC);
  ring(R.bInner, R.bOuter, colors.ringB);
  ring(R.aInner, R.aOuter, colors.ringA);
  ring(2.18, R.aOuter, colors.ringEdge);
}
