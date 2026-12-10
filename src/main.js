import "./styles/main.css";
import texts from "./i18n/es.js";
import { setupCanvas } from "./render/canvas.js";

const canvas = document.getElementById("sky");

// Screen readers announce the canvas as an image with this description.
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", texts.sky.label);

// The background color is defined once, in the CSS variables.
const backgroundColor = getComputedStyle(document.documentElement)
  .getPropertyValue("--color-bg")
  .trim();

setupCanvas(canvas, (ctx, { width, height }) => {
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, width, height);
});
