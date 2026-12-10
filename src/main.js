import "./styles/main.css";
import texts from "./i18n/es.js";
import { DEG_TO_RAD } from "./astro/angles.js";
import { FING } from "./astro/location.js";
import { solarSystemPositions } from "./astro/solarSystem.js";
import { setupCanvas } from "./render/canvas.js";
import { screenScale } from "./render/projection.js";
import { drawSky } from "./render/sky.js";
import { SKY_STYLE } from "./render/theme.js";
import { loadStars } from "./services/catalog.js";
import { attachGestures } from "./ui/gestures.js";
import { pickObject, selectableMagLimit } from "./ui/picking.js";
import { dragView, initialView, zoomView } from "./ui/viewState.js";

const canvas = document.getElementById("sky");

// Screen readers announce the canvas as an image with this description.
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", texts.sky.label);

let stars = [];
let view = null; // where we look: { azDeg, altDeg, fovDeg }
let userMoved = false; // until the first drag or zoom, the view follows the screen size
let screenSize = { width: 0, height: 0 };

// Sun, Moon and planets move slowly: recompute them at most every 30 s
// instead of on every frame while dragging.
let bodies = [];
let bodiesTime = 0;
function currentBodies(date) {
  if (Math.abs(date - bodiesTime) > 30_000) {
    bodies = solarSystemPositions(date, FING);
    bodiesTime = date.getTime();
  }
  return bodies;
}

let hits = []; // where each object was drawn in the last frame, for taps
let selected = null; // tapped object: { kind: "star" | "body", id }

const { redraw } = setupCanvas(canvas, (ctx, size) => {
  screenSize = size;
  if (!userMoved) view = initialView(size);
  const date = new Date();
  hits = drawSky(ctx, size, {
    stars,
    bodies: currentBodies(date),
    date,
    observer: FING,
    view,
    style: SKY_STYLE,
    texts,
    selected,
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
  onTap(point) {
    // Tapping empty sky clears the selection
    // How spread out the sky is on this screen, in pixels per degree
    const pxPerDeg = screenScale(screenSize.width, view.fovDeg) * DEG_TO_RAD;
    const hit = pickObject(hits, point, { maxStarMag: selectableMagLimit(pxPerDeg) });
    selected = hit && { kind: hit.kind, id: hit.id };
    requestRedraw();
  },
});

stars = await loadStars();
redraw();

// The sky turns about 0.25° per minute: redraw once a minute to follow it.
setInterval(requestRedraw, 60_000);
