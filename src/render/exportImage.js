/**
 * The sky of a special date (step 45): the three pictures that can be
 * downloaded or shared, each with a frame, the facts of the day and the
 * Astereon logo and name. Santiago liked the three designs of the test page
 * and asked for all of them to be made at once, to choose one:
 *
 * - "postal" (4:5, 1080 × 1350): the important part of the sky in a rounded
 *   frame; below, the date, the time and place, what is in the middle, what
 *   happened that day, the coordinates and the logo.
 * - "chart" (4:5): the whole sky in a circle with a double violet ring, like
 *   the "sky of the day you were born" posters; below, the place, the date
 *   and one line. Cleaner than the rest (asked by Santiago): stars to
 *   magnitude 4.2, no deep sky, no Uranus or Neptune (main.js draws it so).
 * - "story" (9:16, 1080 × 1920): the sky edge to edge for phone stories,
 *   the logo at the top and a card at the bottom.
 *
 * The sky itself is drawn by main.js (drawSky in sky.js, at the chosen
 * date), through the drawSky callback; here, only the frame and the words.
 * Always in the normal colors, also in red night mode: the picture is to keep.
 */

export const EXPORT_FORMATS = [
  { id: "postal", width: 1080, height: 1350 },
  { id: "chart", width: 1080, height: 1350 },
  { id: "story", width: 1080, height: 1920 },
];

/** CSS pixels per picture pixel when the sky is drawn: bigger names and stars than at 1. */
export const SKY_SCALE = { postal: 2.5, chart: 2.4, story: 2.5 };

const COLORS = {
  background: "#0B0E1A",
  text: "#E8EAF2",
  muted: "#9AA0B8",
  faint: "#5E6480",
  accent: "#8B5CF6",
  gold: "#F0B45A",
  card: "rgba(21, 26, 46, 0.88)",
  border: "rgba(255, 255, 255, 0.12)",
};
const SANS = '"Inter Variable", system-ui, sans-serif';
const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';

/**
 * @typedef {object} ExportContent
 * @property {string} date "20 de julio de 1969"
 * @property {string} weekday "domingo"
 * @property {string} time "20:30"
 * @property {string} place "Montevideo"
 * @property {string} coords "34,92° S · 56,17° O"
 * @property {string} skyOf "El cielo de Montevideo"
 * @property {string} what what is in the middle, like "Luna creciente (34 %), al oeste"
 * @property {{title: string, text: string, line: string} | null} history
 *   line: the history for one line ("Ese día: …" or "1976 · …")
 * @property {string} specialDate "Una fecha especial"
 * @property {string} shortDate "20 · 07 · 1969"
 * @property {HTMLImageElement | ImageBitmap} logo
 * @property {string} brand "Astereon"
 */

/**
 * Draws one picture.
 *
 * @param {CanvasRenderingContext2D} ctx of a canvas of the format's size
 * @param {string} formatId "postal", "chart" or "story"
 * @param {ExportContent} content
 * @param {(ctx: CanvasRenderingContext2D, box: {x: number, y: number, width: number, height: number}, kind: string) => void} drawSky
 *   draws the sky inside the box (kind: the format id)
 */
export function drawExport(ctx, formatId, content, drawSky) {
  const draw = { postal: drawPostal, chart: drawChart, story: drawStory }[formatId];
  ctx.save();
  draw(ctx, content, drawSky);
  ctx.restore();
}

function drawPostal(ctx, c, drawSky) {
  const W = 1080;
  const H = 1350;
  const m = 48;
  fill(ctx, W, H);
  const box = { x: m, y: m, width: W - 2 * m, height: 900 };
  ctx.save();
  rounded(ctx, box, 28);
  ctx.clip();
  drawSky(ctx, box, "postal");
  ctx.restore();
  rounded(ctx, box, 28);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  const x = m + 8;
  const width = W - 2 * x;
  let y = box.y + box.height + 92;
  text(ctx, fit(ctx, c.date, width, 700, 64), x, y, { size: 64, weight: 700 });
  y += 52;
  text(ctx, fit(ctx, `${c.weekday} · ${c.time} · ${c.place}`.toUpperCase(), width, 400, 26, MONO, 2), x, y, {
    size: 26,
    color: COLORS.muted,
    font: MONO,
    spacing: 2,
  });
  y += 66;
  if (c.what) text(ctx, fit(ctx, c.what, width, 400, 30), x, y, { size: 30 });
  if (c.history) {
    y += 48;
    text(ctx, fit(ctx, c.history.line, width, 600, 30), x, y, { size: 30, weight: 600, color: COLORS.gold });
  }
  text(ctx, fit(ctx, c.coords, 560, 400, 22, MONO), x, H - 42, { size: 22, color: COLORS.faint, font: MONO });
  brand(ctx, c, W - m - 4, H - 50, 48, "right");
}

function drawChart(ctx, c, drawSky) {
  const W = 1080;
  const H = 1350;
  fill(ctx, W, H);
  const r = 420;
  const cx = W / 2;
  const cy = 110 + r;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2 * Math.PI);
  ctx.clip();
  drawSky(ctx, { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r }, "chart");
  ctx.restore();
  ring(ctx, cx, cy, r + 14, COLORS.accent, 3);
  ring(ctx, cx, cy, r + 26, "rgba(139, 92, 246, 0.35)", 1.5);

  const width = W - 120;
  let y = cy + r + 110;
  text(ctx, fit(ctx, c.skyOf.toUpperCase(), width, 400, 26, SANS, 6), cx, y, {
    size: 26,
    color: COLORS.muted,
    align: "center",
    spacing: 6,
  });
  y += 70;
  text(ctx, fit(ctx, `${c.date} · ${c.time}`, width, 700, 54), cx, y, { size: 54, weight: 700, align: "center" });
  y += 56;
  const line = c.history ? c.history.line : c.what;
  if (line) text(ctx, fit(ctx, line, width, 500, 30), cx, y, { size: 30, weight: 500, color: COLORS.gold, align: "center" });
  brand(ctx, c, cx, H - 52, 40, "center");
}

function drawStory(ctx, c, drawSky) {
  const W = 1080;
  const H = 1920;
  fill(ctx, W, H);
  drawSky(ctx, { x: 0, y: 0, width: W, height: H }, "story");
  // A dark band at the top, so the logo and the date read over any star name
  const shade = ctx.createLinearGradient(0, 0, 0, 320);
  shade.addColorStop(0, "rgba(11, 14, 26, 0.95)");
  shade.addColorStop(0.55, "rgba(11, 14, 26, 0.8)");
  shade.addColorStop(1, "rgba(11, 14, 26, 0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, 320);
  brand(ctx, c, 64, 110, 60, "left");
  text(ctx, c.shortDate, W - 64, 128, { size: 34, font: MONO, align: "right" });

  const m = 48;
  const box = { x: m, y: 1300, width: W - 2 * m, height: 560 };
  rounded(ctx, box, 36);
  ctx.fillStyle = COLORS.card;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
  ctx.lineWidth = 2;
  ctx.stroke();
  const x = box.x + 48;
  const width = box.width - 96;
  let y = box.y + 84;
  text(ctx, c.specialDate.toUpperCase(), x, y, { size: 24, weight: 700, color: COLORS.accent, spacing: 4 });
  y += 72;
  text(ctx, fit(ctx, c.date, width, 700, 60), x, y, { size: 60, weight: 700 });
  y += 48;
  const weekday = c.weekday.charAt(0).toUpperCase() + c.weekday.slice(1);
  text(ctx, fit(ctx, `${weekday} · ${c.time} · ${c.place}`, width, 400, 28), x, y, { size: 28, color: COLORS.muted });
  if (c.history) {
    y += 76;
    text(ctx, fit(ctx, c.history.title, width, 700, 36), x, y, { size: 36, weight: 700, color: COLORS.gold });
    ctx.font = `400 28px ${SANS}`;
    const lines = wrap(ctx, c.history.text, width).slice(0, 3);
    for (const line of lines) {
      y += 42;
      text(ctx, line, x, y, { size: 28, color: "#C9CDDD" });
    }
  }
  if (c.what) text(ctx, fit(ctx, c.what, width, 400, 26), x, box.y + box.height - 48, { size: 26, color: COLORS.muted });
}

// ---------------------------------------------------------------------------
// Pieces

function fill(ctx, width, height) {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, width, height);
}

function rounded(ctx, { x, y, width, height }, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function ring(ctx, cx, cy, radius, color, lineWidth) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
  ctx.stroke();
}

function text(ctx, value, x, y, { size, weight = 400, color = COLORS.text, font = SANS, align = "left", spacing = 0 }) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(value, x, y);
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
}

/** The text, cut with "…" if it is wider than maxWidth at that font. */
export function fit(ctx, value, maxWidth, weight, size, font = SANS, spacing = 0) {
  ctx.font = `${weight} ${size}px ${font}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
  let result = value;
  if (ctx.measureText(result).width > maxWidth) {
    while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) result = result.slice(0, -1);
    result = `${result.trimEnd()}…`;
  }
  if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  return result;
}

/** Words in lines no wider than maxWidth, with the font already set. */
export function wrap(ctx, value, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of value.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** The logo and "Astereon", aligned to x. */
function brand(ctx, c, x, y, size, align) {
  ctx.font = `700 ${size * 0.62}px ${SANS}`;
  const total = size * 1.3 + ctx.measureText(c.brand).width;
  const left = align === "right" ? x - total : align === "center" ? x - total / 2 : x;
  ctx.drawImage(c.logo, left, y - size / 2, size, size);
  text(ctx, c.brand, left + size * 1.3, y + size * 0.22, { size: size * 0.62, weight: 700 });
}
