/**
 * The sky's color by the Sun's altitude:
 * light blue by day, orange toward the Sun at sunset and sunrise, then
 * darker and darker until the night's background. Stars fade in as the sky
 * darkens, and the landscape is lit by day.
 *
 * Like the verdict of the night (src/ui/tonight/nightNote.js), these colors and
 * limits are the app's own rule, chosen by eye: not a model of the
 * atmosphere. They only lean on the three twilights of the USNO ("Rise,
 * Set, and Twilight Definitions", aa.usno.navy.mil/faq/RST_defs): civil
 * twilight ends with the Sun 6° below the horizon; during nautical twilight
 * (to −12°) sailors can take sights of stars; after astronomical twilight
 * (−18°) the Sun's scattered light is weaker than the starlight.
 *
 * All of it can be turned off with the "Color del cielo" switch in the
 * layers panel; night mode keeps the sky black.
 */

import { DEG_TO_RAD } from "../astro/angles.js";

/**
 * Faintest magnitude shown, by the Sun's altitude: [sunAltDeg, magnitude].
 * By day only the Sun, the Moon and Venus (magnitude about −4); the
 * brightest stars around the end of civil twilight; about magnitude 4 at
 * the end of nautical twilight; every star of the catalog (down to 5) once
 * it is fully dark. An approximation, not a measurement.
 */
const STAR_LIMITS = [
  [-1, -4],
  [-4, -1],
  [-6, 1],
  [-9, 2.5],
  [-12, 4],
  [-15, 5],
  [-18, 7],
];

/** Interpolates a table of [x, value] rows sorted from high x to low x. */
function lookup(table, x, mix) {
  if (x >= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [xi, vi] = table[i];
    if (x >= xi) {
      const [xp, vp] = table[i - 1];
      return mix(vp, vi, (xp - x) / (xp - xi));
    }
  }
  return table[table.length - 1][1];
}

const mixNumber = (a, b, t) => a + (b - a) * t;
const mixColor = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/**
 * Faintest magnitude that can be seen with the Sun at this altitude.
 *
 * @param {number} sunAltDeg
 */
export function starLimitMag(sunAltDeg) {
  return lookup(STAR_LIMITS, sunAltDeg, mixNumber);
}

/**
 * How strongly an object of this magnitude is drawn: 1 well above the
 * limit, fading to 0 over the last magnitude, so stars come out one by one
 * instead of popping in.
 */
export function starFade(mag, limitMag) {
  return Math.min(1, Math.max(0, limitMag - mag));
}

/**
 * How strongly constellation lines and names are drawn. A constellation is
 * a drawing between stars, so it comes out with them: hidden while only
 * stars brighter than magnitude 2 show (the Sun higher than about −8°),
 * fully drawn once stars of magnitude 4 do (the Sun at −12°). At night,
 * with the "Color del cielo" switch off and in red mode, limitMag is
 * Infinity: always fully drawn.
 */
export function constellationFade(limitMag) {
  return Math.min(1, Math.max(0, (limitMag - 2) / 2));
}

/**
 * The three key colors of the sky with the Sun at this altitude: straight
 * up, at the horizon away from the Sun, and the glow toward the Sun.
 *
 * @param {Array<[number, number[], number[], number[]]>} keys style.daylight.keys
 * @returns {{zenith: number[], horizon: number[], glow: number[]}}
 */
export function skyKeyColors(keys, sunAltDeg) {
  const [zenith, horizon, glow] = [1, 2, 3].map((k) =>
    lookup(
      keys.map((row) => [row[0], row[k]]),
      sunAltDeg,
      mixColor,
    ),
  );
  return { zenith, horizon, glow };
}

/** Below this altitude of the Sun the sky is just the night's background. */
export const nightFrom = (keys) => keys[keys.length - 1][0];

/**
 * The sky's color in one direction.
 *
 * @param {{zenith: number[], horizon: number[], glow: number[]}} colors from skyKeyColors()
 * @param {number} upSin sine of the direction's altitude (0 at the horizon, 1 straight up)
 * @param {number} sunCos cosine of the angle between the direction and the Sun
 * @param {number} sunAltDeg
 * @param {object} shape style.daylight: horizonPower, glowSpread, aureole
 * @returns {number[]} [r, g, b]
 */
export function skyColorAt(colors, upSin, sunCos, sunAltDeg, shape) {
  const h = (1 - Math.max(0, upSin)) ** shape.horizonPower; // 1 at the horizon, 0 straight up
  let g = Math.exp(-(1 - sunCos) * shape.glowSpread) * (0.35 + 0.65 * h);
  // The bright aureole right around the Sun, while it is up or just set
  if (sunAltDeg > shape.aureole.untilSunAltDeg)
    g += Math.exp(-(1 - sunCos) * shape.aureole.spread) * shape.aureole.strength;
  return mixColor(mixColor(colors.zenith, colors.horizon, h), colors.glow, Math.min(1, g));
}

/**
 * How much "day" the landscape and the ground get: 0 with the Sun 6°
 * below the horizon (end of civil twilight) or lower, 1 with the Sun 6°
 * above it or higher. Rounded to fifths, so only six versions of the
 * landscape ever need drawing (see main.js).
 */
export function landscapeDaylight(sunAltDeg) {
  const t = Math.min(1, Math.max(0, (sunAltDeg + 6) / 12));
  return Math.round(t * 5) / 5;
}

/** "#rrggbb", "rgb(…)" or "rgba(…)" as [r, g, b, a]; arrays as they are. */
function parseColor(color) {
  if (Array.isArray(color)) return color;
  if (color.startsWith("#")) return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).concat(1);
  const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
  return [r, g, b, a];
}

const css = ([r, g, b, a = 1]) => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${+a.toFixed(3)})`;

/**
 * The landscape's colors between night (t = 0) and day (t = 1). Windows
 * stay lit until it is clearly day.
 *
 * @param {object} night SKY_STYLE.landscape
 * @param {object} day SKY_STYLE.daylight.landscape (only the colors that change)
 * @param {number} t from landscapeDaylight()
 */
export function mixLandscape(night, day, t) {
  if (t <= 0) return night;
  const colors = { ...night };
  for (const [key, dayColor] of Object.entries(day)) {
    const mixed = mixColor(parseColor(night[key]), parseColor(dayColor), t);
    colors[key] = Array.isArray(dayColor) ? mixed.map(Math.round) : css(mixed);
  }
  // Lights stay on until it is quite light
  if (t < 0.6) {
    for (const key of ["window", "fingWindow", "cityLight", "streetLight"]) colors[key] = night[key];
  }
  return colors;
}

/**
 * The ground's colors (outside the landscape's panorama) between night
 * and day, matching the landscape's land.
 */
export function mixGround(horizon, landscapeColors) {
  const land = parseColor(landscapeColors.land);
  return { ...horizon, ground: css(land), groundBottom: css(land.map((v, i) => (i < 3 ? v * 0.45 : v))) };
}

let scratch = null; // small canvas reused every frame

/**
 * Paints the sky's background: computed on a coarse grid (one point every
 * `step` CSS pixels) and stretched smoothly over the screen, which is fast
 * enough for every frame on a phone. For each point, the projection is
 * turned around (screen → direction in the sky) to know its altitude and
 * how far it is from the Sun.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width: number, height: number}} size
 * @param {ReturnType<import("./projection.js").fitView>} frame
 * @param {{altDeg: number, azDeg: number}} sun
 * @param {object} daylight style.daylight from theme.js
 */
export function drawSkyBackground(ctx, size, frame, sun, daylight) {
  const colors = skyKeyColors(daylight.keys, sun.altDeg);
  scratch ??= globalThis.document?.createElement("canvas") ?? null;
  if (!scratch) {
    ctx.fillStyle = css(colors.zenith);
    ctx.fillRect(0, 0, size.width, size.height);
    return;
  }
  const step = daylight.gridPx;
  const columns = Math.ceil(size.width / step) + 1;
  const rows = Math.ceil(size.height / step) + 1;
  if (scratch.width !== columns || scratch.height !== rows) Object.assign(scratch, { width: columns, height: rows });
  const small = scratch.getContext("2d");
  const image = small.createImageData(columns, rows);

  const alt = sun.altDeg * DEG_TO_RAD;
  const az = sun.azDeg * DEG_TO_RAD;
  const toSun = [Math.cos(alt) * Math.sin(az), Math.cos(alt) * Math.cos(az), Math.sin(alt)];
  const { forward, right, up } = frame.view;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      // Plane coordinates of this point, then the inverse stereographic
      // projection: a point at distance ρ from the center is an angle
      // c = 2·atan(ρ/2) away from where we look
      const x = (i * step - size.width / 2) / frame.scale;
      const y = (size.height / 2 - j * step) / frame.scale;
      const rho = Math.hypot(x, y);
      const c = 2 * Math.atan(rho / 2);
      const k = rho > 0 ? Math.sin(c) / rho : 0;
      const cosC = Math.cos(c);
      const dx = forward[0] * cosC + (right[0] * x + up[0] * y) * k;
      const dy = forward[1] * cosC + (right[1] * x + up[1] * y) * k;
      const dz = forward[2] * cosC + (right[2] * x + up[2] * y) * k;
      const color = skyColorAt(colors, dz, dx * toSun[0] + dy * toSun[1] + dz * toSun[2], sun.altDeg, daylight);
      const o = (j * columns + i) * 4;
      image.data[o] = color[0];
      image.data[o + 1] = color[1];
      image.data[o + 2] = color[2];
      image.data[o + 3] = 255;
    }
  }
  small.putImageData(image, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(scratch, 0, 0, columns * step, rows * step);
  ctx.restore();
}
