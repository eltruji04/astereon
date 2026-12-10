// Fonts chosen in step 16, served with the app (SIL Open Font License 1.1)
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles/main.css";
import "./styles/card.css";
import "./styles/time.css";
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
import { loadLandscape } from "./services/landscape.js";
import { buildPanorama, sceneItems, skylineOf } from "./render/landscape3d.js";
import { createCard } from "./ui/card.js";
import { isShown, loadLayers, saveLayers } from "./ui/layers.js";
import { createLayersPanel } from "./ui/layersPanel.js";
import { applyNightMode, loadNightMode, saveNightMode } from "./ui/nightMode.js";
import { cardInfo } from "./ui/cardInfo.js";
import { attachGestures } from "./ui/gestures.js";
import { pickObject, selectableMagLimit } from "./ui/picking.js";
import { createTimePanel } from "./ui/timePanel.js";
import { currentTime, liveState } from "./ui/timeState.js";
import { dragView, initialView, zoomView } from "./ui/viewState.js";

const canvas = document.getElementById("sky");

// The page's language, from the texts file (screen readers use it)
document.documentElement.lang = texts.lang;

// Screen readers announce the canvas as an image with this description.
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", texts.sky.label);

let stars = [];
let starsById = new Map();
// 3D landscape (step 20): the model, its skyline, and one panorama per color style
let landscapeScene = null;
let landscapeItems = null;
let skyline = null;
const panoramas = new Map(); // style -> panorama strip, drawn the first time it is needed

/** The landscape for the current style (drawing its panorama the first time). */
function currentLandscape(style) {
  if (!landscapeScene) return null;
  if (!panoramas.has(style)) {
    const createCanvas = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
    panoramas.set(style, buildPanorama(landscapeScene, landscapeItems, style.landscape, createCanvas));
  }
  return { skyline, panorama: panoramas.get(style) };
}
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

/** Sky colors: the red ones in night mode. */
const skyStyle = () => (night ? NIGHT_SKY_STYLE : SKY_STYLE);

let hits = []; // where each object was drawn in the last frame, for taps
let layers = loadLayers(); // what is shown (step 18), remembered between visits
let night = loadNightMode(); // red night mode (step 19), remembered too
applyNightMode(night);
let selected = null; // tapped object: { kind: "star" | "body", id }
let timeState = liveState(); // the moment shown (step 23): now, or one the user picked
const timePanelElement = document.getElementById("time-panel");

const { redraw } = setupCanvas(canvas, (ctx, size) => {
  screenSize = size;
  if (!userMoved) view = initialView(size, size.height - timePanelElement.getBoundingClientRect().top);
  const date = currentTime(timeState);
  hits = drawSky(ctx, size, {
    stars,
    bodies: currentBodies(date),
    date,
    observer: FING,
    view,
    style: skyStyle(),
    texts,
    selected,
    layers,
    landscape: layers.landscape ? currentLandscape(skyStyle()) : null,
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
  const info = cardInfo(object, currentTime(timeState), FING, texts, { simulated: !timeState.live });
  card.show(info, cards[cardKey(selected)] ?? null);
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

// Time control (step 23): a slider across the night, day arrows and "Ahora"
const timePanel = createTimePanel(timePanelElement, {
  texts,
  location: FING,
  getState: () => timeState,
  onChange(state, settled) {
    timeState = state;
    requestRedraw();
    // While the slider is dragged only the sky follows; the card waits until it is let go
    if (settled && card.isOpen && selected) showCard();
  },
});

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

// The 3D landscape comes after the stars: the sky never waits for it
loadLandscape().then((scene) => {
  landscapeScene = scene;
  landscapeItems = sceneItems(scene, SKY_STYLE.landscape.lightFromAzDeg);
  skyline = skylineOf(landscapeItems);
  requestRedraw();
});

// Card content is not needed to draw the sky: load it afterwards, and
// refresh the card if one was opened before it arrived.
loadCards().then((loaded) => {
  cards = loaded;
  if (card.isOpen && selected) showCard();
});

// Canvas text (cardinal points, names) only uses Inter once it has loaded:
// load it, then draw again.
document.fonts.load(`600 15px ${FONT}`).then(requestRedraw);

// The sky turns about 0.25° per minute: while showing "now", redraw once a
// minute to follow it, and update the clock and the card's facts ("altitude now").
setInterval(() => {
  if (!timeState.live) return;
  requestRedraw();
  timePanel.update();
  if (card.isOpen && selected) showCard();
}, 60_000);
