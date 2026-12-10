import "./styles/main.css";
import texts from "./i18n/es.js";
import { FING } from "./astro/location.js";
import { setupCanvas } from "./render/canvas.js";
import { drawSky } from "./render/sky.js";
import { SKY_STYLE } from "./render/theme.js";
import { loadStars } from "./services/catalog.js";
import { attachGestures } from "./ui/gestures.js";
import { dragView, initialView, zoomView } from "./ui/viewState.js";

const canvas = document.getElementById("sky");

// Screen readers announce the canvas as an image with this description.
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", texts.sky.label);

let stars = [];
let view = null; // where we look: { azDeg, altDeg, fovDeg }
let userMoved = false; // until the first drag or zoom, the view follows the screen size
let screenSize = { width: 0, height: 0 };

const { redraw } = setupCanvas(canvas, (ctx, size) => {
  screenSize = size;
  if (!userMoved) view = initialView(size);
  drawSky(ctx, size, {
    stars,
    date: new Date(),
    observer: FING,
    view,
    style: SKY_STYLE,
    cardinals: texts.cardinals,
  });
});

// Gestures can fire many times per frame; draw at most once per frame.
let frameRequested = false;
function requestRedraw() {
  if (frameRequested) return;
  frameRequested = true;
  requestAnimationFrame(() => {
    frameRequested = false;
    redraw();
  });
}

attachGestures(canvas, {
  onDrag(dx, dy) {
    userMoved = true;
    view = dragView(view, dx, dy, screenSize.width);
    requestRedraw();
  },
  onZoom(factor) {
    userMoved = true;
    view = zoomView(view, factor);
    requestRedraw();
  },
});

stars = await loadStars();
redraw();

// The sky turns about 0.25° per minute: redraw once a minute to follow it.
setInterval(requestRedraw, 60_000);
