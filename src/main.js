// Fonts chosen in step 16, served with the app (SIL Open Font License 1.1)
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles/main.css";
import "./styles/card.css";
import texts from "./i18n/es.js";
import { DEG_TO_RAD } from "./astro/angles.js";
import { FING } from "./astro/location.js";
import { solarSystemPositions } from "./astro/solarSystem.js";
import { setupCanvas } from "./render/canvas.js";
import { screenScale } from "./render/projection.js";
import { drawSky } from "./render/sky.js";
import { FONT, NIGHT_SKY_STYLE, SKY_STYLE } from "./render/theme.js";
import { cardKey, loadCards } from "./services/cards.js";
import { loadStars } from "./services/catalog.js";
import { createCard } from "./ui/card.js";
import { isShown, loadLayers, saveLayers } from "./ui/layers.js";
import { createLayersPanel } from "./ui/layersPanel.js";
import { applyNightMode, loadNightMode, saveNightMode } from "./ui/nightMode.js";
import { cardInfo } from "./ui/cardInfo.js";
import { attachGestures } from "./ui/gestures.js";
import { pickObject, selectableMagLimit } from "./ui/picking.js";
import { dragView, initialView, zoomView } from "./ui/viewState.js";

const canvas = document.getElementById("sky");

// The page's language, from the texts file (screen readers use it)
document.documentElement.lang = texts.lang;

// Screen readers announce the canvas as an image with this description.
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", texts.sky.label);

let stars = [];
let starsById = new Map();
let cards = {}; // photos, texts and links for some objects (step 17), loaded after the sky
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
let layers = loadLayers(); // what is shown (step 18), remembered between visits
let night = loadNightMode(); // red night mode (step 19), remembered too
applyNightMode(night);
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
    style: night ? NIGHT_SKY_STYLE : SKY_STYLE,
    texts,
    selected,
    layers,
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

// Object card: opens when an object is tapped (step 16)
const card = createCard(document.getElementById("card"), {
  texts,
  style: SKY_STYLE,
  onClose() {
    selected = null;
    requestRedraw();
  },
});

/** Fills the card with the selected object's facts for this moment. */
function showCard() {
  const object =
    selected.kind === "star"
      ? { kind: "star", star: starsById.get(selected.id) }
      : { kind: "body", id: selected.id };
  card.show(cardInfo(object, new Date(), FING, texts), cards[cardKey(selected)] ?? null);
}

// Layers button and panel (step 18)
const layersPanel = createLayersPanel(
  { button: document.getElementById("layers-button"), panel: document.getElementById("layers-panel") },
  {
    texts,
    getLayers: () => layers,
    onChange(newLayers) {
      layers = newLayers;
      saveLayers(layers);
      // The selected object was hidden: nothing left to show in its card
      if (selected && !isShown(selected, layers)) {
        selected = null;
        if (card.isOpen) card.close();
      }
      requestRedraw();
    },
    getNight: () => night,
    onNightChange(on) {
      night = on;
      saveNightMode(night);
      applyNightMode(night);
      requestRedraw();
    },
  },
);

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
    // How spread out the sky is on this screen, in pixels per degree
    const pxPerDeg = screenScale(screenSize.width, view.fovDeg) * DEG_TO_RAD;
    const hit = pickObject(hits, point, { maxStarMag: selectableMagLimit(pxPerDeg) });
    if (hit) {
      selected = { kind: hit.kind, id: hit.id };
      showCard();
    } else {
      // Tapping empty sky closes whatever panel is open; the card's onClose clears the selection
      card.close();
      layersPanel.close();
    }
    requestRedraw();
  },
});

stars = await loadStars();
starsById = new Map(stars.map((star) => [star.id, star]));
redraw();

// Card content is not needed to draw the sky: load it afterwards, and
// refresh the card if one was opened before it arrived.
loadCards().then((loaded) => {
  cards = loaded;
  if (card.isOpen && selected) showCard();
});

// Canvas text (cardinal points, names) only uses Inter once it has loaded:
// load it, then draw again.
document.fonts.load(`600 15px ${FONT}`).then(requestRedraw);

// The sky turns about 0.25° per minute: redraw once a minute to follow it,
// and update the card's facts ("altitude now").
setInterval(() => {
  requestRedraw();
  if (card.isOpen && selected) showCard();
}, 60_000);
