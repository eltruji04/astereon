/**
 * Jupiter's four big moons next to its disk, once the disk shows (zooming in).
 * Positions come from src/astro/jupiterMoons.js.
 *
 * Jupiter's disk is drawn enlarged (src/render/planetDisks.js), so the moons
 * cannot be at their real distance: Io would be inside the disk. Their
 * distances are measured in drawn Jupiter radii and compressed like the disk
 * sizes (MOON_DISTANCE_POWER): each one stays on its side, in its order and
 * on the line of Jupiter's equator, as binoculars show them, and Callisto
 * (up to 26 radii away) still fits on a phone.
 */

import { fillLabel } from "./labelHalo.js";

/** Distance in Jupiter radii → drawn distance in radii: r^0.55 (Callisto, 26 → 6). */
const MOON_DISTANCE_POWER = 0.55;

/** See the hits below. */
const MOON_TAP_MAG = -2;

/**
 * Where each moon goes on the screen.
 *
 * @param {{x: number, y: number}} center Jupiter on the screen
 * @param {number} radius Jupiter's drawn radius (px)
 * @param {{x: {x: number, y: number}, y: {x: number, y: number}}} axes from diskAxes()
 * @param {import("../astro/jupiterMoons.js").JupiterMoon[]} moons
 * @returns {Array<import("../astro/jupiterMoons.js").JupiterMoon & {sx: number, sy: number}>}
 */
export function placeMoons(center, radius, axes, moons) {
  return moons.map((moon) => {
    const r = Math.hypot(moon.x, moon.y);
    // Over the disk (crossing in front) it keeps its real place on the disk
    const k = r > 1 ? r ** MOON_DISTANCE_POWER / r : 1;
    const dx = moon.x * k * radius;
    const dy = moon.y * k * radius;
    return {
      ...moon,
      sx: center.x + axes.x.x * dx + axes.y.x * dy,
      sy: center.y + axes.x.y * dx + axes.y.y * dy,
    };
  });
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof placeMoons>} placed
 * @param {{x: number, y: number}} center Jupiter on the screen
 * @param {number} radius Jupiter's drawn radius
 * @param {object} style SKY_STYLE.bodies.moons
 * @param {Record<string, string>} names moon names from i18n
 * @param {{alpha?: number, selectedId?: string | null}} [options] alpha: how much
 *   the disk shows (0 to 1); selectedId: the selected moon
 * @returns {import("../ui/sky/picking.js").Hit[]}
 */
export function drawJupiterMoons(ctx, placed, center, radius, style, names, options = {}) {
  const { alpha = 1, selectedId = null } = options;
  const hits = [];
  ctx.save();
  ctx.globalAlpha *= alpha;

  const labels = [];
  for (const moon of placed) {
    if (moon.behind) continue;
    ctx.beginPath();
    ctx.arc(moon.sx, moon.sy, style.radius, 0, Math.PI * 2);
    if (moon.inShadow) {
      // In Jupiter's shadow it goes dark: only an outline
      ctx.strokeStyle = style.shadow;
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      if (moon.inFront) {
        ctx.fillStyle = style.edge;
        ctx.beginPath();
        ctx.arc(moon.sx, moon.sy, style.radius + 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(moon.sx, moon.sy, style.radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = style.color;
      ctx.fill();
    }
    // The selected one gets its name in the selection instead
    if (!moon.inFront && moon.id !== selectedId) labels.push(moon);
    hits.push({
      kind: "moon",
      id: moon.id,
      x: moon.sx,
      y: moon.sy,
      radius: style.radius + 2,
      // For taps, as bright as Jupiter (the brightness picking counts goes no
      // brighter than −2): the one closer to the finger wins, not always Jupiter
      mag: MOON_TAP_MAG,
      name: names[moon.id],
    });
  }

  if (labels.length) {
    // Each name under its moon; if it would touch another name, a moon or
    // Jupiter, above it, on its outer side or a line lower (if not, left out)
    ctx.font = style.label.font;
    ctx.fillStyle = style.label.color;
    ctx.textBaseline = "middle";
    const gap = style.label.gap;
    const taken = [
      // Jupiter's name, above its disk
      { x: center.x - 32, y: center.y - radius - gap - 10, w: 64, h: 16 },
      ...placed.map((m) => ({ x: m.sx - 3, y: m.sy - 3, w: 6, h: 6 })),
    ];
    for (const moon of [...labels].sort((a, b) => a.sx - b.sx)) {
      const text = names[moon.id];
      const width = ctx.measureText(text).width + 6;
      const outward = moon.sx < center.x ? -1 : 1;
      const spots = [
        { x: moon.sx - width / 2, y: moon.sy + gap },
        { x: moon.sx - width / 2, y: moon.sy - gap },
        { x: outward > 0 ? moon.sx + 5 : moon.sx - 5 - width, y: moon.sy },
        { x: moon.sx - width / 2, y: moon.sy + 2 * gap },
      ];
      for (const spot of spots) {
        const box = { x: spot.x, y: spot.y - 6, w: width, h: 12 };
        const clear = taken.every(
          (o) => box.x >= o.x + o.w || o.x >= box.x + box.w || box.y >= o.y + o.h || o.y >= box.y + box.h,
        );
        // The box's closest point to Jupiter's center must be off its disk
        const nearX = Math.min(Math.max(center.x, box.x), box.x + box.w);
        const nearY = Math.min(Math.max(center.y, box.y), box.y + box.h);
        if (!clear || Math.hypot(nearX - center.x, nearY - center.y) <= radius + 3) continue;
        taken.push(box);
        ctx.textAlign = "left";
        fillLabel(ctx, text, box.x + 3, spot.y, style.label.halo);
        break;
      }
    }
  }
  ctx.restore();
  return hits;
}
