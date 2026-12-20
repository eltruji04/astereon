/**
 * Astereon's entry point: it keeps the app's state (where we look, the
 * moment shown, what is selected), draws the sky, connects every panel to
 * it and loads the data. The astronomy is in astro/, the drawing in
 * render/, each panel in ui/ and the larger pieces of wiring in app/.
 */
import "@fontsource-variable/inter"; // fonts served with the app (SIL Open Font License 1.1)
import "@fontsource-variable/jetbrains-mono";
import "./styles/index.css";
import texts, { LANGUAGE_IDS, saveLanguage } from "./i18n/index.js";
import { DEG_TO_RAD } from "./astro/angles.js";
import { createSkyContext, starToHorizontal } from "./astro/coordinates.js";
import { nightAround } from "./astro/events.js";
import { citySky } from "./astro/lightPollution.js";
import { satellitePosition } from "./astro/satellites.js";
import { tonightSky } from "./astro/tonightSky.js";
import { BODY_IDS, FAINT_PLANET_IDS, bodyPosition, toObserver } from "./astro/solarSystem.js";
import { createLandscapes } from "./app/landscapes.js";
import { createObjectPath } from "./app/objectPath.js";
import { createPictures } from "./app/pictures.js";
import { createPlayback } from "./app/playback.js";
import { createPositions } from "./app/positions.js";
import { createTours } from "./app/tours.js";
import { registerServiceWorker } from "./pwa/register.js";
import { setupCanvas } from "./render/canvas.js";
import { fitView, screenScale } from "./render/projection.js";
import { drawSky, skyLimits } from "./render/sky.js";
import { landscapeDaylight } from "./render/skyColor.js";
import { FONT, NIGHT_SKY_STYLE, SKY_STYLE } from "./render/theme.js";
import { createTrails } from "./render/trails.js";
import { cardKey, loadCards } from "./services/cards.js";
import { loadStars } from "./services/catalog.js";
import { loadConstellations } from "./services/constellations.js";
import { loadDeepSky } from "./services/deepsky.js";
import { loadHistory } from "./services/history.js";
import { loadLightMap } from "./services/lightPollution.js";
import { loadMeteors } from "./services/meteors.js";
import { loadMilkyWay } from "./services/milkyWay.js";
import { loadNews } from "./services/news.js";
import { loadSatellites } from "./services/satellites.js";
import { REFRESH_MS, loadWeather } from "./services/weather.js";
import { createCard } from "./ui/card/card.js";
import { cardInfo } from "./ui/card/cardInfo.js";
import { createDatePanel } from "./ui/date/datePanel.js";
import { createExportScreen } from "./ui/date/exportScreen.js";
import { createEventsPanel } from "./ui/events/eventsPanel.js";
import { createNoticeBar } from "./ui/events/noticeBar.js";
import { createInstaller } from "./ui/layers/install.js";
import { loadLandscapeChoice, saveLandscapeChoice } from "./ui/layers/landscapeChoice.js";
import { isShown, layerOf, loadLayers, saveLayers } from "./ui/layers/layers.js";
import { createLayersPanel } from "./ui/layers/layersPanel.js";
import { applyNightMode, loadNightMode, saveNightMode } from "./ui/layers/nightMode.js";
import {
  askPosition,
  loadPlaceChoice,
  placeKey,
  placeLabel,
  placeLocation,
  placeName,
  savePlaceChoice,
} from "./ui/placeChoice.js";
import { createPointInvite, inviteDone, shouldInvite } from "./ui/point/pointInvite.js";
import { canPoint, createPointMode, pointIcon } from "./ui/point/pointMode.js";
import { buildSearchIndex } from "./ui/search/search.js";
import { createSearchPanel } from "./ui/search/searchPanel.js";
import { createEdgeArrows, placeArrows } from "./ui/sky/edgeArrows.js";
import { coachDone, shouldCoach } from "./ui/sky/coachSeen.js";
import { createGestureCoach } from "./ui/sky/gestureCoach.js";
import { attachGestures } from "./ui/sky/gestures.js";
import { pickObject, selectableMagLimit } from "./ui/sky/picking.js";
import {
  FLY_DURATION_MS,
  MIN_ALT_DEG,
  dragView,
  flyView,
  horizonViewAltitude,
  initialView,
  viewTowards,
  viewTowardsUncovered,
  zoomView,
} from "./ui/sky/viewState.js";
import { markTarget, nightMarks } from "./ui/time/barMarks.js";
import { createTimePanel } from "./ui/time/timePanel.js";
import { currentTime, liveState, pickTime } from "./ui/time/timeState.js";
import { createToast } from "./ui/toast.js";
import { eventTarget } from "./ui/tonight/tonightContent.js";
import { createTonightScreen } from "./ui/tonight/tonightScreen.js";
import { isNewNight, markNightSeen } from "./ui/tonight/tonightSeen.js";
import { createWeatherPanel } from "./ui/tonight/weatherPanel.js";

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const canvas = document.getElementById("sky");
document.documentElement.lang = texts.lang; // screen readers use it

// Where the sky is computed from: Montevideo (the FING) or the phone's GPS.
// One object, passed to every panel: when the place changes its fields are
// replaced, so everyone reads the new place.
let placeChoice = loadPlaceChoice();
const place = { ...placeLocation(placeChoice) };
let placeStatus = null; // what the GPS is doing: "searching", an error reason, or null
let placeRequest = 0; // counts GPS requests, so a late answer to an old one is ignored

// Screen readers announce the canvas as an image with this description
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", texts.sky.label(placeName(texts, place)));

// Everything loaded from public/data/, filled as each file arrives (the stars first)
const data = {
  stars: [],
  starsById: new Map(),
  constellations: [],
  deepSky: [], // galaxies, clusters and nebulae
  deepSkyById: new Map(),
  milkyWay: null, // its map and star dust
  lightMap: null, // artificial sky brightness, for the city's sky
  satellites: [], // the ISS, Tiangong and Hubble
  satellitesById: new Map(),
  cards: {}, // photos, texts and links for some objects
  showers: [], // meteor showers from the IMO calendar
  news: null, // latest news; [] if they could not load
  dayFacts: [], // what happened on each day of the year
};

let view = null; // where we look: { azDeg, altDeg, fovDeg }
let shownView = null; // the view drawn last: the normal one, or the phone's while pointing
let userMoved = false; // until the first drag or zoom, the view follows the screen size
let dateViewMoved = false; // dragged or zoomed after going to a date: the pictures then follow the user's view
let screenSize = { width: 0, height: 0 };
let flight = null; // the view flying to an object: { from, to, start, target }
let hits = []; // where each object was drawn in the last frame, for taps
let selected = null; // { kind: "star" | "body" | "deepsky" | "satellite" | "constellation" | "point", id }
let timeState = liveState(); // the moment shown: now, or one the user picked
let layers = loadLayers(); // what is shown, remembered between visits
let night = loadNightMode(); // red night mode, remembered too
applyNightMode(night);
let landscapeId = loadLandscapeChoice(); // Parque Rodó, Pocitos or the Mirador
let forecast; // from Open-Meteo: undefined until it answers, null if there is none
let searchIndex = []; // filled when the stars arrive

const positions = createPositions(place, data);
const whereIs = (target) => positions.positionOf(target, currentTime(timeState));
const landscapes = createLandscapes(place, requestRedraw);
const trails = createTrails(() => document.createElement("canvas"));
const objectPath = createObjectPath({ texts, place, positionOf: positions.positionOf });
const pictures = createPictures({
  texts,
  place,
  data,
  nightLandscape: () => landscapes.current(landscapeId, SKY_STYLE, 0),
});

/** Sky colors: the red ones in night mode. */
const skyStyle = () => (night ? NIGHT_SKY_STYLE : SKY_STYLE);

/** The city's sky at the place, computed again only when the place changes. */
let cityCache = { key: "", value: null };
function currentCitySky() {
  if (!data.lightMap) return null;
  const key = `${place.latDeg},${place.lonDeg}`;
  if (cityCache.key !== key) cityCache = { key, value: citySky(data.lightMap, place) };
  return cityCache.value;
}

/** An object's name, as the search lists it (a point on the sky carries its own). */
function nameOf({ kind, id, name }) {
  if (kind === "point") return name ?? "";
  if (kind === "moon") return texts.jupiterMoons[id];
  return searchIndex.find((entry) => entry.kind === kind && entry.id === id)?.name ?? "";
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

const timePanelElement = document.getElementById("time-panel");
const tourCardElement = document.getElementById("tour-card");
const toursButton = document.getElementById("tours-button");
const pointButton = document.getElementById("point-button");
const pointInviteElement = document.getElementById("point-invite");
const fabBar = document.querySelector(".fab-bar");

/** Height covered at the bottom of the screen: the time control, a tour's card or, pointing the phone, its buttons. */
const coveredBottom = () =>
  pointMode.isOn
    ? pointMode.coveredBottom()
    : screenSize.height - (tourCardElement.hidden ? timePanelElement : tourCardElement).getBoundingClientRect().top;

// Pointing the phone at the sky, over the drawing or the camera
const pointMode = createPointMode(
  { button: pointButton, hud: document.getElementById("point-hud"), video: document.getElementById("camera") },
  {
    texts,
    location: place,
    onEnter() {
      pointInvite.finish(); // pointing was found: the invitation is not needed any more
      playback.stop();
      flight = null;
      toast.hide();
      if (!timeState.live) setTime(liveState()); // the sky shown is the real one, now
      requestRedraw();
    },
    onExit: () => requestRedraw(),
    onChange: () => requestRedraw(),
    onMessage: (text) => toast.show(text),
  },
);

// The first night on a phone, an invitation to point it
const pointInvite = createPointInvite(pointInviteElement, {
  texts,
  icon: pointIcon(34),
  onTry: () => pointMode.enter(), // right after the tap: iPhones only ask for the sensors then
  onLater: () => toast.show(texts.pointing.invite.laterMessage),
});

// ---------------------------------------------------------------------------
// Arrows at the edge
// ---------------------------------------------------------------------------

/** Space left between the arrows and the edges of the free part of the screen. */
const EDGE_MARGIN_PX = 22;

// Toward what is out of view: tapping one flies there (and selects it)
const edgeArrows = createEdgeArrows(document.getElementById("edge-arrows"), {
  label: texts.sky.arrowLabel,
  onChoose: ({ target }) => flyTo(whereIs(target), target),
});

/**
 * The arrows for this frame: the chosen object, then the Moon and the
 * planets that can be seen now (brightest first; not Uranus and Neptune,
 * which need binoculars), if they are out of the free part of the screen.
 */
function arrowsNow(size, shown, bodies) {
  // The free part of the screen: under the buttons at the top, above the
  // time control (or a tour's card) and the buttons over it
  const box = {
    left: 0,
    right: size.width,
    top: fabBar.getBoundingClientRect().bottom,
    bottom: size.height - coveredBottom() - toursButton.offsetHeight - 12,
  };
  if (box.bottom - box.top < 6 * EDGE_MARGIN_PX) return [];
  const items = [];
  if (selected) {
    const position = whereIs(selected);
    if (position)
      items.push({
        key: `${selected.kind}:${selected.id}`,
        target: selected,
        name: nameOf(selected),
        chosen: true,
        ...position,
      });
  }
  if (layers.planets) {
    const { cityLimitMag } = skyLimits({
      bodies,
      style: skyStyle(),
      layers,
      city: layers.city ? currentCitySky() : null,
    });
    const seen = bodies
      .filter(
        (body) =>
          body.id !== "Sun" &&
          !FAINT_PLANET_IDS.includes(body.id) &&
          body.altDeg > 0 &&
          (body.id === "Moon" || body.mag < cityLimitMag) &&
          !(selected?.kind === "body" && selected.id === body.id),
      )
      .sort((a, b) => (a.id === "Moon" ? -1 : b.id === "Moon" ? 1 : a.mag - b.mag));
    for (const body of seen) {
      const target = { kind: "body", id: body.id };
      items.push({
        key: `body:${body.id}`,
        target,
        name: nameOf(target),
        chosen: false,
        altDeg: body.altDeg,
        azDeg: body.azDeg,
      });
    }
  }
  return placeArrows(items, fitView(size, shown).toScreen, box, { inset: EDGE_MARGIN_PX });
}

const { redraw } = setupCanvas(canvas, (ctx, size) => {
  screenSize = size;
  if (!userMoved && !pointMode.isOn) view = initialView(size, coveredBottom());
  // Pointing the phone: its view, once the sensors have answered. Over the
  // camera the sky is transparent and the real buildings replace the landscape.
  const pointing = pointMode.isOn;
  shownView = (pointing && pointMode.view(size)) || view;
  const overCamera = pointing && pointMode.camera;
  const date = currentTime(timeState);
  const bodies = positions.bodiesAt(date);
  // How lit the landscape is: always night with the sky's color off or in night mode
  const sun = bodies.find((body) => body.id === "Sun");
  const day = layers.skyColor && skyStyle().daylight && sun ? landscapeDaylight(sun.altDeg) : 0;
  hits = drawSky(ctx, size, {
    stars: data.stars,
    bodies,
    date,
    observer: place,
    view: shownView,
    overCamera,
    style: skyStyle(),
    texts,
    selected,
    selectedPosition: selected ? { ...whereIs(selected), name: nameOf(selected) } : null,
    layers,
    constellations: data.constellations,
    deepSky: data.deepSky,
    milkyWay: data.milkyWay,
    city: layers.city ? currentCitySky() : null,
    satellites: data.satellites,
    landscape: layers.landscape && !overCamera ? landscapes.current(landscapeId, skyStyle(), day) : null,
    path: objectPath.current(date, layers),
    trails: pointing ? null : trails,
  });
  edgeArrows.update(pointing ? [] : arrowsNow(size, shownView, bodies));
  if (pointing) {
    pointMode.update(hits, size, shownView, selectableMagLimit(screenScale(size.width, shownView.fovDeg) * DEG_TO_RAD));
  } else {
    // The buttons above the time control (or the tour's card) follow its height
    const bottom = `${coveredBottom() + 12}px`;
    pointButton.style.bottom = bottom;
    toursButton.style.bottom = bottom;
    if (pointInvite.isOpen) pointInviteElement.style.bottom = bottom;
  }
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

// ---------------------------------------------------------------------------
// The moment shown
// ---------------------------------------------------------------------------

// ▶ in the time control: the night plays in 20 seconds and the stars leave trails
const playback = createPlayback({
  place,
  trails,
  getTime: () => currentTime(timeState),
  setTime(date) {
    timeState = pickTime(date);
  },
  onFrame() {
    redraw();
    timePanel.update();
  },
  onRefresh() {
    weatherPanel.update();
    refreshCard();
  },
  onStop() {
    timePanel.update();
    weatherPanel.update();
    tonightScreen.update();
    refreshCard();
  },
});

/** Shows another moment (or "now"): stops the night playing and moves the time control and the weather to it. */
function setTime(state) {
  playback.stop();
  timeState = state;
  timePanel.update();
  weatherPanel.update();
}

// A slider across the night, day arrows, ▶ and "Ahora"
const timePanel = createTimePanel(timePanelElement, {
  texts,
  location: place,
  getState: () => timeState,
  isPlaying: () => playback.isPlaying,
  onPlay: () => playback.toggle(),
  onPickDate: () => datePanel.open(),
  // What happens during each night, under the bar (the showers and the ISS arrive after the stars)
  marksFor: (night) =>
    nightMarks(
      tonightSky(new Date((+night.sunset + +night.sunrise) / 2), place, {
        showers: data.showers,
        issRecord: data.satellitesById.get("iss")?.record ?? null,
      }),
    ),
  // Tapping one shows that moment, looking toward it (like an event)
  onMark: (mark) => showMoment(mark.date, markTarget(mark), mark.event ?? null),
  onChange(state, settled) {
    playback.stop(); // the user takes the time over
    timeState = state;
    requestRedraw();
    weatherPanel.update();
    if (settled) tonightScreen.update();
    // While the slider is dragged only the sky follows; the card waits until it is let go
    if (settled) refreshCard();
  },
});

// ---------------------------------------------------------------------------
// The object card
// ---------------------------------------------------------------------------

const card = createCard(document.getElementById("card"), {
  texts,
  style: SKY_STYLE,
  onClose() {
    selected = tours.currentTarget(); // during a tour the ring goes back to the stop
    requestRedraw();
  },
  onPath() {
    if (!selected) return;
    objectPath.toggle(selected);
    showCard();
    requestRedraw();
  },
});

/** Fills the card with the selected object's facts for this moment. */
function showCard() {
  const object =
    selected.kind === "star"
      ? { kind: "star", star: data.starsById.get(selected.id) }
      : selected.kind === "deepsky"
        ? { kind: "deepsky", object: data.deepSkyById.get(selected.id) }
        : selected.kind === "satellite"
          ? { kind: "satellite", id: selected.id, record: data.satellitesById.get(selected.id).record }
          : { kind: selected.kind === "moon" ? "moon" : "body", id: selected.id };
  const info = cardInfo(object, currentTime(timeState), place, texts, { simulated: !timeState.live });
  card.show(info, data.cards[cardKey(selected)] ?? null, { pathShown: objectPath.isOf(selected) });
}

const cardElement = document.getElementById("card");
const CARD_CLEARANCE_PX = 28; // room for the selection ring and its name

/**
 * After a tap opens the card: if the card covers the tapped point, the view
 * turns so the object is seen. On phones the card is a sheet at the bottom
 * and the object goes to the middle of the sky above it; on computers the
 * card is at the top right and the object goes to the middle of the screen.
 * While pointing the phone the sensors move the view, so nothing moves.
 *
 * The card's box is read from its layout (offset*), not from
 * getBoundingClientRect, which would include the sliding-in transform.
 *
 * @param {{x: number, y: number}} point where the finger or the mouse was
 */
function keepClearOfCard(point) {
  if (pointMode.isOn || !selected) return;
  const top = cardElement.offsetTop;
  const left = cardElement.offsetLeft;
  const bottom = top + cardElement.offsetHeight;
  const right = left + cardElement.offsetWidth;
  const m = CARD_CLEARANCE_PX;
  const covered = point.x > left - m && point.x < right + m && point.y > top - m && point.y < bottom + m;
  if (!covered) return;
  const position = whereIs(selected);
  const sheet = bottom >= screenSize.height - 1; // a sheet from the bottom, not the corner card
  const to = sheet
    ? viewTowardsUncovered(view, position, screenSize, screenSize.height - top, MIN_ALT_DEG)
    : viewTowards(view, position, MIN_ALT_DEG);
  userMoved = true;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  flight = { from: view, to, start: performance.now() - (reduceMotion ? FLY_DURATION_MS : 0), target: null };
  requestAnimationFrame(flyFrame);
}

/** Writes the open card again, for a new moment or new data. */
function refreshCard() {
  if (card.isOpen && selected) showCard();
}

// ---------------------------------------------------------------------------
// Layers and place
// ---------------------------------------------------------------------------

const REOPEN_LAYERS_KEY = "astereon.reopenLayers";
const installer = createInstaller(); // a button at the bottom of the layers panel, when the browser allows it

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
    getLandscape: () => landscapeId,
    onLandscapeChange(id) {
      landscapeId = id;
      saveLandscapeChoice(id);
      landscapes.prepare(id);
      requestRedraw();
    },
    installer,
    getNight: () => night,
    onNightChange(on) {
      night = on;
      saveNightMode(night);
      applyNightMode(night);
      requestRedraw();
    },
    getPlace: () => ({ location: place, status: placeStatus }),
    getCitySky: currentCitySky,
    onPlaceChoose(id) {
      if (id === "gps") {
        if (placeChoice.mode !== "gps") askGps();
        return;
      }
      placeRequest += 1; // a GPS answer still on the way is not wanted any more
      placeStatus = null;
      if (placeChoice.mode !== "montevideo") applyPlace({ mode: "montevideo" });
    },
    onPlaceRefresh: () => askGps(),
    languages: LANGUAGE_IDS,
    onLanguageChange(lang) {
      saveLanguage(lang);
      // Every panel is drawn again in the new language; the layers panel opens again after the reload
      try {
        sessionStorage.setItem(REOPEN_LAYERS_KEY, "1");
      } catch {
        // Storage blocked: the panel just stays closed
      }
      location.reload();
    },
  },
);

// After choosing another language the page reloads: the layers panel comes back open
try {
  if (sessionStorage.getItem(REOPEN_LAYERS_KEY)) {
    sessionStorage.removeItem(REOPEN_LAYERS_KEY);
    document.getElementById("layers-button").click();
  }
} catch {
  // Storage blocked: nothing to reopen
}

/**
 * Computes everything again for another place: the sky, the weather, the
 * time bar's nights, the events, tonight's screen and the open card. Far
 * from Montevideo the landscape becomes a flat ground.
 */
function applyPlace(choice) {
  placeChoice = choice;
  savePlaceChoice(choice);
  Object.assign(place, placeLocation(choice));
  positions.forget();
  canvas.setAttribute("aria-label", texts.sky.label(placeName(texts, place)));
  landscapes.prepare(landscapeId);
  forecast = undefined;
  refreshWeather();
  timePanel.update();
  weatherPanel.update();
  tonightScreen.update();
  eventsPanel.refresh();
  noticeBar.update();
  datePanel.update();
  refreshCard();
  requestRedraw();
}

/**
 * Asks the GPS where the phone is, and uses it if it answers. While it
 * searches, or if it fails, the place kept last time stays and the layers
 * panel says what happened.
 */
function askGps() {
  const request = ++placeRequest;
  placeStatus = "searching";
  layersPanel.refresh();
  askPosition().then((answer) => {
    if (request !== placeRequest) return; // a landscape of Montevideo was chosen meanwhile
    placeStatus = answer.ok ? null : answer.reason;
    if (answer.ok && placeKey(placeLocation(answer.choice)) !== placeKey(place)) applyPlace(answer.choice);
    layersPanel.refresh();
  });
}

// ---------------------------------------------------------------------------
// Weather
// ---------------------------------------------------------------------------

// The forecast for the hour shown, and the night hour by hour
const weatherPanel = createWeatherPanel(
  { chip: document.getElementById("weather-chip"), panel: document.getElementById("weather-panel") },
  {
    texts,
    location: place,
    getForecast: () => forecast,
    getTime: () => currentTime(timeState),
    onPickTime(date) {
      setTime(pickTime(date));
      requestRedraw();
      refreshCard();
    },
    onChip: () => tonightScreen.open(),
  },
);

function refreshWeather() {
  const asked = placeKey(place);
  return loadWeather({ ...place }).then((loaded) => {
    if (placeKey(place) !== asked) return; // the place changed meanwhile: its own request is on the way
    forecast = loaded;
    weatherPanel.update();
    tonightScreen.update();
  });
}

// ---------------------------------------------------------------------------
// Search and flying to an object
// ---------------------------------------------------------------------------

// Short message at the bottom (like "Saturno está bajo el horizonte"), above
// the "Apuntar" and "Recorridos" buttons (hidden while pointing or in a tour: 0 px)
const toast = createToast(document.getElementById("toast"), {
  closeLabel: texts.search.closeMessage,
  coveredBottom: () => {
    const button = pointMode.isOn ? 0 : Math.max(pointButton.offsetHeight, toursButton.offsetHeight);
    return coveredBottom() + (button ? button + 12 : 0);
  },
});

const searchPanel = createSearchPanel(
  { button: document.getElementById("search-button"), panel: document.getElementById("search-panel") },
  {
    texts,
    getIndex: () => searchIndex,
    whereIs,
    onChoose: (entry) => flyTo(whereIs(entry), { kind: entry.kind, id: entry.id }),
  },
);

/**
 * Turns the view toward a position and, if there is a target, selects it
 * (showing its layer if it was hidden).
 *
 * @param {{altDeg: number, azDeg: number}} position where to look
 * @param {{kind: string, id: string} | null} target the object to select, if any
 * @param {{fovDeg?: number, uncovered?: boolean}} [options] fovDeg: zoom to this field;
 *   uncovered: leave the object in the middle of what the bottom card does not cover
 */
function flyTo(position, target, { fovDeg = view.fovDeg, uncovered = false } = {}) {
  const layer = target && layerOf(target.kind);
  if (layer && !layers[layer]) {
    layers = { ...layers, [layer]: true };
    saveLayers(layers);
  }
  selected = target;
  userMoved = true;
  toast.hide();
  // Below the horizon: look straight at it. Higher: keep the horizon where
  // the starting view has it, so a low object sits above the ground.
  const lowest = position.altDeg < 0 ? MIN_ALT_DEG : horizonViewAltitude(screenSize, fovDeg, coveredBottom());
  const zoomed = { ...view, fovDeg };
  const to = uncovered
    ? viewTowardsUncovered(zoomed, position, screenSize, coveredBottom(), lowest)
    : viewTowards(zoomed, position, lowest);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  flight = { from: view, to, start: performance.now() - (reduceMotion ? FLY_DURATION_MS : 0), target };
  requestAnimationFrame(flyFrame);
}

/** One frame of the flight; at the end, says so if the landscape hides the object. */
function flyFrame(now) {
  if (!flight) return;
  const t = (now - flight.start) / FLY_DURATION_MS;
  view = flyView(flight.from, flight.to, t);
  redraw();
  if (t < 1) {
    requestAnimationFrame(flyFrame);
    return;
  }
  // Landed. If the landscape hides the object (below the horizon or behind
  // a building), a dashed ring shows where it is and a message says so, with
  // a button for its card (constellations have none). With the landscape
  // off everything is drawn, so there is nothing to say. A meteor shower's
  // radiant is just a direction: no target.
  const target = flight.target;
  flight = null;
  if (!target || !layers.landscape || target.kind === "point") return;
  const { kind, id } = target;
  const position = whereIs(target);
  const hidden =
    kind === "constellation" ? position.altDeg < 0 : !hits.some((hit) => hit.kind === kind && hit.id === id);
  if (!hidden) return;
  const words = texts.search;
  const name = nameOf(target);
  const message = position.altDeg < 0 ? words.hiddenBelow(name) : words.hiddenBehind(name);
  toast.show(message, kind === "constellation" ? null : { label: words.openCard, run: showCard });
}

// ---------------------------------------------------------------------------
// Events, news, notices and tonight's summary
// ---------------------------------------------------------------------------

/** What the events are computed from: the meteor showers and the ISS's orbit. */
const eventSources = () => ({ showers: data.showers, issRecord: data.satellitesById.get("iss")?.record ?? null });

// The next 3 months; tapping one shows the sky at that moment. A second tab has the news.
const eventsPanel = createEventsPanel(
  { button: document.getElementById("events-button"), panel: document.getElementById("events-panel") },
  {
    texts,
    location: place,
    getSources: eventSources,
    getNews: () => data.news,
    onChoose: (event) => showMoment(event.date, eventTarget(event), event),
  },
);

// Notices while the app is open: "En 12 min pasa la ISS"...
const noticeBar = createNoticeBar(document.getElementById("notice"), {
  texts,
  location: place,
  getSources: eventSources,
  onShow({ kind, event }) {
    if (kind === "now") showLive(eventTarget(event));
    else showMoment(event.date, eventTarget(event), event);
  },
});

// Tonight in 30 seconds: a welcome screen the first time each night, and again from the weather summary
const tonightScreen = createTonightScreen(document.getElementById("tonight-screen"), {
  texts,
  location: place,
  getSources: () => ({ forecast: forecast ?? null, ...eventSources() }),
  getTime: () => currentTime(timeState),
  onChoose: ({ date, target, event }) => showMoment(date, target, event),
  onShowHours: () => weatherPanel.open(),
  onClose() {
    const next = afterTonight;
    afterTonight = null;
    // After the "back" that closed it is done: a panel opened during it would close too
    if (next) setTimeout(next, 0);
  },
});
let afterTonight = null; // what comes when tonight's screen closes the first time: the gestures' steps

// How to move around the sky: three steps, once
const gestureCoach = createGestureCoach(document.getElementById("coach-screen"), { texts });

/**
 * Shows the sky at a moment, looking toward an object (selecting it), or
 * toward a meteor shower's radiant.
 *
 * @param {Date} date
 * @param {{kind: string, id: string} | null} target
 * @param {object | null} event the event, for a meteor shower (target null)
 */
function showMoment(date, target, event) {
  setTime(pickTime(date));
  if (card.isOpen) card.close();
  if (!target) {
    // Look toward the radiant, the point the meteors seem to come from
    const { raDeg, decDeg } = event.shower.radiant;
    flyTo(starToHorizontal({ raHours: raDeg / 15, decDeg }, createSkyContext(date, place)), null);
    return;
  }
  flyTo(whereIs(target), target);
}

/** Back to "now", looking toward an object: for something happening right now, like the ISS passing. */
function showLive(target) {
  setTime(liveState());
  if (card.isOpen) card.close();
  flyTo(whereIs(target), target);
}

// ---------------------------------------------------------------------------
// A special date and its pictures
// ---------------------------------------------------------------------------

// The date of the time control opens a panel to pick any date from 1600 to
// 2400, see what happened that day in the sky and in the history of
// astronomy, and make three pictures to download or share.
const datePanel = createDatePanel(document.getElementById("date-panel"), {
  texts,
  location: place,
  getSources: () => ({ showers: data.showers, history: data.dayFacts }),
  getState: () => timeState,
  placeText: () => placeLabel(texts, place),
  onGo(date) {
    setTime(pickTime(date));
    tonightScreen.update();
    // Look at the most important part of that moment's sky (the same as the pictures)
    flyTo(pictures.importantAt(date).target, null);
    dateViewMoved = false;
  },
  onChoose: ({ date, target, event }) => showMoment(date, target, event),
  onMakeImage() {
    const date = currentTime(timeState);
    const userView = dateViewMoved && view ? { ...view } : null;
    const title = texts.exportImage.title(texts.specialDate.plainDate(date, place.timeZone));
    exportScreen.open({ title, make: () => pictures.build(date, userView) });
  },
});

const exportScreen = createExportScreen(document.getElementById("export-screen"), { texts });

// ---------------------------------------------------------------------------
// Guided tours
// ---------------------------------------------------------------------------

const tours = createTours({
  elements: { button: toursButton, panel: document.getElementById("tours-panel"), card: tourCardElement },
  texts,
  place,
  data,
  getState: () => timeState,
  positionOf: positions.positionOf,
  nameOf,
  stopPlaying: () => playback.stop(),
  moveTime: (date) => setTime(pickTime(date)),
  flyTo,
  openCard(target) {
    selected = { kind: target.kind, id: target.id };
    showCard();
  },
  closeCard() {
    if (card.isOpen) card.close();
  },
  onExit() {
    selected = null;
    if (card.isOpen) card.close();
    timePanel.update();
    requestRedraw();
  },
});

// ---------------------------------------------------------------------------
// Gestures on the sky
// ---------------------------------------------------------------------------

attachGestures(canvas, {
  onDrag(dx, dy) {
    if (pointMode.isOn) {
      pointMode.drag(dx, dy, screenSize); // the phone moves the view; only "Ajustar" uses the finger
      return;
    }
    flight = null; // the user takes over
    userMoved = true;
    dateViewMoved = true;
    view = dragView(view, dx, dy, screenSize.width);
    requestRedraw();
  },
  onZoom(factor) {
    if (pointMode.isOn) {
      pointMode.zoom(factor);
      return;
    }
    flight = null;
    userMoved = true;
    dateViewMoved = true;
    view = zoomView(view, factor);
    requestRedraw();
  },
  onTap(point) {
    // How spread out the sky is on this screen, in pixels per degree
    const pxPerDeg = screenScale(screenSize.width, (shownView ?? view).fovDeg) * DEG_TO_RAD;
    const hit = pickObject(hits, point, { maxStarMag: selectableMagLimit(pxPerDeg) });
    if (hit) {
      selected = { kind: hit.kind, id: hit.id };
      showCard();
      keepClearOfCard(point);
    } else {
      // Tapping empty sky closes whatever panel is open; the card's onClose clears the selection
      // (a constellation chosen in the search has no card: clear it here)
      if (selected?.kind === "constellation" && !tours.isRunning) selected = null;
      card.close();
      layersPanel.close();
      searchPanel.close();
      weatherPanel.close();
      eventsPanel.close();
      datePanel.close();
    }
    requestRedraw();
  },
});

// ---------------------------------------------------------------------------
// Loading the data: the stars first, everything else after them
// ---------------------------------------------------------------------------

data.stars = await loadStars();
data.starsById = new Map(data.stars.map((star) => [star.id, star]));
const bodyIds = BODY_IDS.map((id) => ({ id }));
const rebuildSearch = () => {
  searchIndex = buildSearchIndex(data.stars, bodyIds, texts, data.constellations, data.deepSky, data.satellites);
};
rebuildSearch();
redraw();

loadConstellations().then((loaded) => {
  data.constellations = loaded;
  rebuildSearch();
  requestRedraw();
});

loadDeepSky().then((loaded) => {
  data.deepSky = loaded;
  data.deepSkyById = new Map(loaded.map((object) => [object.id, object]));
  rebuildSearch();
  requestRedraw();
});

// Without its map the sky just has no Milky Way
loadMilkyWay()
  .then((loaded) => {
    data.milkyWay = loaded;
    requestRedraw();
  })
  .catch(() => {});

// Without its map the "Cielo de ciudad" button just changes nothing
loadLightMap()
  .then((loaded) => {
    data.lightMap = loaded;
    layersPanel.refresh();
    requestRedraw();
  })
  .catch(() => {});

const weatherLoaded = refreshWeather(); // asked again every hour (see the timer below)

const meteorsLoaded = loadMeteors().then((loaded) => {
  data.showers = loaded;
  timePanel.refreshMarks();
});

// Without it the date panel says nothing happened; the rest works
loadHistory(texts)
  .then((loaded) => {
    data.dayFacts = loaded;
    datePanel.update();
  })
  .catch(() => {});

loadNews(texts.lang)
  .catch(() => [])
  .then((loaded) => {
    data.news = loaded;
    eventsPanel.refresh();
  });

const satellitesLoaded = loadSatellites().then((loaded) => {
  data.satellites = loaded;
  data.satellitesById = new Map(loaded.map((satellite) => [satellite.id, satellite]));
  rebuildSearch();
  timePanel.refreshMarks(); // the ISS's passes
  requestRedraw();
});

// Once the forecast, the meteor showers and the ISS have arrived (or failed):
// tonight's screen the first time the app is opened each night, unless the
// user is already using the sky by then.
Promise.allSettled([weatherLoaded, meteorsLoaded, satellitesLoaded]).then(() => {
  noticeBar.update();
  const { sunset } = nightAround(new Date(), place);
  const isBusy = () =>
    userMoved ||
    card.isOpen ||
    layersPanel.isOpen ||
    searchPanel.isOpen ||
    weatherPanel.isOpen ||
    eventsPanel.isOpen ||
    pointMode.isOn ||
    tours.isRunning;
  const busy = isBusy();
  // The first night on a phone, the invitation to point it (after the gestures' steps, if they show)
  const invite = shouldInvite({
    canPoint: canPoint(),
    done: inviteDone(),
    live: timeState.live,
    sunAltDeg: bodyPosition("Sun", new Date(), toObserver(place)).altDeg,
    busy: busy || pointMode.isOn,
  });
  const showInvite = () => {
    if (!invite || pointMode.isOn || tours.isRunning) return;
    pointInvite.show();
    requestRedraw(); // places it above the time control
  };
  // The first time ever, how to move around the sky; not to someone already moving it
  const coachThen = () => {
    if (shouldCoach({ done: coachDone(), moved: userMoved, busy: isBusy() })) gestureCoach.open(showInvite);
    else showInvite();
  };
  if (!busy && isNewNight(sunset)) {
    // Tonight's screen first; the rest when it closes
    markNightSeen(sunset);
    afterTonight = coachThen;
    tonightScreen.open();
  } else if (!busy) {
    coachThen();
  } else {
    showInvite();
  }
});

landscapes.prepare(landscapeId);

// Every time the app opens it asks the GPS: the sky starts where it was last
// time (the GPS place kept then, or the FING) and moves to the phone's place
// when the GPS answers. If permission is refused or there is no signal, the
// sky stays where it was and the layers panel says why.
askGps();

// Card content is not needed to draw the sky: load it afterwards, and
// refresh the card if one was opened before it arrived.
loadCards().then((loaded) => {
  data.cards = loaded;
  refreshCard();
  tours.refresh();
});

// Canvas text (cardinal points, names) only uses Inter once it has loaded:
// load it, then draw again.
document.fonts.load(`600 15px ${FONT}`).then(requestRedraw);

// ---------------------------------------------------------------------------
// Keeping up with the clock
// ---------------------------------------------------------------------------

// The sky turns about 0.25° per minute: while showing "now", redraw once a
// minute to follow it, and update the clock and the card ("altitude now").
setInterval(() => {
  if (forecast && Date.now() - forecast.fetchedAt > REFRESH_MS) refreshWeather();
  if (!timeState.live) return;
  requestRedraw();
  timePanel.update();
  weatherPanel.update();
  refreshCard();
  tours.refresh();
}, 60_000);

// A satellite crosses the whole sky in a few minutes (the ISS moves about
// half a degree per second): while one is above the horizon and the sky
// shows "now", redraw every second so it moves smoothly, and refresh its
// card every 5 seconds.
let satelliteTicks = 0;
setInterval(() => {
  if (!timeState.live || !layers.satellites || data.satellites.length === 0) return;
  const now = new Date();
  const anyUp = data.satellites.some(({ record }) => (satellitePosition(record, now, place)?.altDeg ?? -90) > -1);
  if (anyUp) requestRedraw();
  satelliteTicks += 1;
  if (satelliteTicks % 5 === 0 && card.isOpen && selected?.kind === "satellite") showCard();
}, 1_000);

registerServiceWorker();
