import "./styles/main.css";
import texts from "./i18n/es.js";
import { FING } from "./astro/location.js";
import { setupCanvas } from "./render/canvas.js";
import { drawSky } from "./render/sky.js";
import { loadStars } from "./services/catalog.js";

const canvas = document.getElementById("sky");

// Screen readers announce the canvas as an image with this description.
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", texts.sky.label);

// Colors are defined once, in the CSS variables.
const css = getComputedStyle(document.documentElement);
const colors = {
  background: css.getPropertyValue("--color-bg").trim(),
  star: css.getPropertyValue("--color-text").trim(),
};

let stars = [];

const { redraw } = setupCanvas(canvas, (ctx, size) =>
  drawSky(ctx, size, { stars, date: new Date(), observer: FING, colors }),
);

stars = await loadStars();
redraw();

// The sky turns about 0.25° per minute: redraw once a minute to follow it.
setInterval(redraw, 60_000);
