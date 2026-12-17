// Fonts chosen in step 16, served with the app (SIL Open Font License 1.1)
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./styles/main.css";
import "./styles/card.css";
import "./styles/time.css";
import "./styles/search.css";
import "./styles/weather.css";
import "./styles/events.css";
import "./styles/tonight.css";
import "./styles/notice.css";
import "./styles/point.css";
import "./styles/date.css";
import "./styles/tours.css";
import texts from "./i18n/es.js";
import { DEG_TO_RAD, compassIndex } from "./astro/angles.js";
import { createSkyContext, starToHorizontal } from "./astro/coordinates.js";
import { satellitePosition } from "./astro/satellites.js";
import { BODY_IDS, FAINT_PLANET_IDS, bodyPosition, solarSystemPositions, toObserver } from "./astro/solarSystem.js";
import { eclipseEvents } from "./astro/skyEvents.js";
import { playRange, playTime, samplePath, wholeHours } from "./astro/paths.js";
import { buildTours, tourMoment } from "./astro/tours.js";
import { setupCanvas } from "./render/canvas.js";
import { screenScale } from "./render/projection.js";
import { ALL_LAYERS, drawSky } from "./render/sky.js";
import { EXPORT_FORMATS, SKY_SCALE, drawExport } from "./render/exportImage.js";
import { FONT, NIGHT_SKY_STYLE, SKY_STYLE } from "./render/theme.js";
import { landscapeDaylight, mixLandscape } from "./render/skyColor.js";
import { cardKey, loadCards } from "./services/cards.js";
import { loadStars } from "./services/catalog.js";
import { loadConstellations } from "./services/constellations.js";
import { loadDeepSky } from "./services/deepsky.js";
import { loadMilkyWay } from "./services/milkyWay.js";
import { loadLightMap } from "./services/lightPollution.js";
import { citySky } from "./astro/lightPollution.js";
import { loadLandscape } from "./services/landscape.js";
import { loadSatellites } from "./services/satellites.js";
import { loadNews } from "./services/news.js";
import { loadMeteors } from "./services/meteors.js";
import { loadHistory } from "./services/history.js";
import { findPlaceName } from "./services/placeName.js";
import { REFRESH_MS, loadWeather } from "./services/weather.js";
import { buildPanorama, panoramaLayout, sceneItems, skylineOf } from "./render/landscape3d.js";
import { createTrails, resetTrails } from "./render/trails.js";
import { createCard } from "./ui/card/card.js";
import { isShown, layerOf, loadLayers, saveLayers } from "./ui/layers/layers.js";
import { loadLandscapeChoice, saveLandscapeChoice } from "./ui/layers/landscapeChoice.js";
import {
  askPosition,
  hasLandscape,
  loadPlaceChoice,
  placeKey,
  placeLabel,
  placeLocation,
  placeName,
  savePlaceChoice,
} from "./ui/placeChoice.js";
import { createLayersPanel } from "./ui/layers/layersPanel.js";
import { createInstaller } from "./ui/layers/install.js";
import { buildSearchIndex } from "./ui/search/search.js";
import { createSearchPanel } from "./ui/search/searchPanel.js";
import { applyNightMode, loadNightMode, saveNightMode } from "./ui/layers/nightMode.js";
import { cardInfo } from "./ui/card/cardInfo.js";
import { attachGestures } from "./ui/sky/gestures.js";
import { pickObject, selectableMagLimit } from "./ui/sky/picking.js";
import { createTimePanel } from "./ui/time/timePanel.js";
import { currentTime, liveState, pickTime } from "./ui/time/timeState.js";
import { createWeatherPanel } from "./ui/tonight/weatherPanel.js";
import { createEventsPanel } from "./ui/events/eventsPanel.js";
import { createNoticeBar } from "./ui/events/noticeBar.js";
import { canPoint, createPointMode, pointIcon } from "./ui/point/pointMode.js";
import { createPointInvite, inviteDone, shouldInvite } from "./ui/point/pointInvite.js";
import { createToast } from "./ui/toast.js";
import { eventTarget } from "./ui/tonight/tonightContent.js";
import { createTonightScreen } from "./ui/tonight/tonightScreen.js";
import { createDatePanel } from "./ui/date/datePanel.js";
import { createToursPanel } from "./ui/tours/toursPanel.js";
import { createTourCard } from "./ui/tours/tourCard.js";
import { stopText, tourSummary } from "./ui/tours/tourText.js";
import { createExportScreen } from "./ui/date/exportScreen.js";
import { isoDay, zonedParts } from "./ui/date/dateChoice.js";
import { historyFor } from "./ui/date/dayHistory.js";
import { FAMOUS, importantTarget, separationDeg } from "./ui/date/exportTarget.js";
import { isNewNight, markNightSeen } from "./ui/tonight/tonightSeen.js";
import { nightAround } from "./astro/events.js";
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

const canvas = document.getElementById("sky");

// The page's language, from the texts file (screen readers use it)
document.documentElement.lang = texts.lang;

// Where the sky is computed from (step 35): Montevideo (the FING) or the
// phone's GPS. One object, passed to every panel: when the place changes its
// fields are replaced, so everyone reads the new place.
let placeChoice = loadPlaceChoice();
const place = { ...placeLocation(placeChoice) };
let placeStatus = null; // what the GPS is doing: "searching", an error reason, or null
let placeRequest = 0; // counts GPS requests, so a late answer to an old one is ignored

// Screen readers announce the canvas as an image with this description.
canvas.setAttribute("role", "img");
canvas.setAttribute("aria-label", texts.sky.label(placeName(texts, place)));

let stars = [];
let starsById = new Map();
let constellations = []; // lines and names (step 24), loaded after the stars
let deepSky = []; // galaxies, clusters and nebulae (step 26), loaded after the stars too
let milkyWay = null; // the Milky Way's map and star dust (step 47), loaded after the stars too
let lightMap = null; // artificial sky brightness (step 48), loaded after the stars too
let cityCache = { key: "", value: null };
/** The city's sky at the place (step 48), computed again only when the place changes. */
function currentCitySky() {
  if (!lightMap) return null;
  const key = `${place.latDeg},${place.lonDeg}`;
  if (cityCache.key !== key) cityCache = { key, value: citySky(lightMap, place) };
  return cityCache.value;
}
let deepSkyById = new Map();
let satellites = []; // the ISS, Tiangong and Hubble (step 27), loaded after the stars too
let satellitesById = new Map();
// 3D landscapes (steps 20 and 28): Parque Rodó or Pocitos, the one chosen
// in the layers panel. Each one, once loaded: its model, its skyline, and
// one panorama per color style and amount of daylight (step 36: six steps
// from night to day), drawn the first time it is needed
let landscapeId = loadLandscapeChoice();
const landscapes = new Map(); // id -> { scene, items, skyline, layout, panoramas: Map(style -> Map(daylight -> strip)) }

/** Loads a landscape the first time it is chosen; the sky never waits for it. */
function prepareLandscape(id) {
  if (landscapes.has(id) || !hasLandscape(place)) return; // far from Montevideo: a flat ground
  landscapes.set(id, null); // loading
  loadLandscape(id).then((scene) => {
    const items = sceneItems(scene, SKY_STYLE.landscape.lightFromAzDeg);
    const skyline = skylineOf(items);
    landscapes.set(id, { scene, items, skyline, layout: panoramaLayout(skyline), panoramas: new Map() });
    requestRedraw();
  });
}

/**
 * The chosen landscape for the current style and daylight (drawing its
 * panorama the first time), or null while it loads.
 *
 * @param {number} day from landscapeDaylight(): 0 at night, 1 by day
 */
function currentLandscape(style, day) {
  if (!hasLandscape(place)) return null; // far from Montevideo: a flat ground (step 35)
  const landscape = landscapes.get(landscapeId);
  if (!landscape) return null;
  const { scene, items, skyline, layout, panoramas } = landscape;
  if (!panoramas.has(style)) panoramas.set(style, new Map());
  const byDaylight = panoramas.get(style);
  if (!byDaylight.has(day)) {
    const createCanvas = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
    const colors = day > 0 ? mixLandscape(style.landscape, style.daylight.landscape, day) : style.landscape;
    byDaylight.set(day, buildPanorama(scene, items, colors, createCanvas, layout));
  }
  return { skyline, panorama: byDaylight.get(day) };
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
    bodies = solarSystemPositions(date, place);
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
let selected = null; // tapped object: { kind: "star" | "body" | "deepsky" | "satellite", id }, or a constellation chosen in the search
let timeState = liveState(); // the moment shown (step 23): now, or one the user picked
const timePanelElement = document.getElementById("time-panel");
// Step 42 (option B): the night playing in 20 seconds, its star trails, and an object's path
let playback = null; // while playing: { range, startedAt, refreshedAt }
const trails = createTrails(() => document.createElement("canvas"));
let pathTarget = null; // { kind, id } whose path tonight is drawn, chosen in its card
let pathCache = { key: "", path: null };

/** Height covered at the bottom of the screen: the time control (or, pointing the phone, its buttons). */
// Guided tours (step 46): the "Recorridos" button and, while a tour runs,
// its card, in the place of the time control
const toursButton = document.getElementById("tours-button");
const tourCardElement = document.getElementById("tour-card");
let tour = null; // the tour running: { id, name, stops, index }
const coveredBottom = () =>
  pointMode.isOn
    ? pointMode.coveredBottom()
    : screenSize.height - (tourCardElement.hidden ? timePanelElement : tourCardElement).getBoundingClientRect().top;

// Step 44 (option C): point the phone at the sky, over the drawing or the camera
const pointButton = document.getElementById("point-button");
const pointMode = createPointMode(
  { button: pointButton, hud: document.getElementById("point-hud"), video: document.getElementById("camera") },
  {
    texts,
    location: place,
    onEnter() {
      // Pointing was found: the invitation is not needed any more
      pointInvite.finish();
      // The sky shown is the real one, now
      stopPlaying();
      flight = null;
      toast.hide();
      if (!timeState.live) {
        timeState = liveState();
        timePanel.update();
        weatherPanel.update();
      }
      requestRedraw();
    },
    onExit() {
      requestRedraw();
    },
    onChange: () => requestRedraw(),
    onMessage: (text) => toast.show(text),
  },
);
// The first night on a phone, an invitation to point it (16/12, chosen by Santiago)
const pointInviteElement = document.getElementById("point-invite");
const pointInvite = createPointInvite(pointInviteElement, {
  texts,
  icon: pointIcon(34),
  onTry: () => pointMode.enter(), // right after the tap: iPhones ask for the sensors then
  onLater: () => toast.show(texts.pointing.invite.laterMessage),
});
let shownView = null; // the view drawn last: the normal one, or the phone's while pointing

const { redraw } = setupCanvas(canvas, (ctx, size) => {
  screenSize = size;
  if (!userMoved && !pointMode.isOn) view = initialView(size, coveredBottom());
  // Pointing the phone (step 44): its view, once the sensors have answered;
  // over the camera the sky is transparent and the real buildings replace the landscape
  const pointing = pointMode.isOn;
  shownView = (pointing && pointMode.view(size)) || view;
  const overCamera = pointing && pointMode.camera;
  const date = currentTime(timeState);
  const bodiesNow = currentBodies(date);
  // How lit the landscape is (step 36); always night with the switch off or in night mode
  const sun = bodiesNow.find((body) => body.id === "Sun");
  const day = layers.skyColor && skyStyle().daylight && sun ? landscapeDaylight(sun.altDeg) : 0;
  hits = drawSky(ctx, size, {
    stars,
    bodies: bodiesNow,
    date,
    observer: place,
    view: shownView,
    overCamera,
    style: skyStyle(),
    texts,
    selected,
    selectedPosition: selected ? { ...whereIs(selected), name: nameOf(selected) } : null,
    layers,
    constellations,
    deepSky,
    milkyWay,
    city: layers.city ? currentCitySky() : null,
    satellites,
    landscape: layers.landscape && !overCamera ? currentLandscape(skyStyle(), day) : null,
    path: currentPath(date),
    trails: pointing ? null : trails,
  });
  if (pointing) {
    pointMode.update(hits, size, shownView, selectableMagLimit(screenScale(size.width, shownView.fovDeg) * DEG_TO_RAD));
  } else {
    pointButton.style.bottom = `${coveredBottom() + 12}px`;
    toursButton.style.bottom = `${coveredBottom() + 12}px`;
    if (pointInvite.isOpen) pointInviteElement.style.bottom = `${coveredBottom() + 12}px`;
  }
});

/**
 * Step 42: the chosen object's path during the night of the moment shown
 * (the coming night, by day), every 5 minutes, with its position at each
 * whole hour and the time written every 2 hours. Computed once per night,
 * object and place.
 */
function currentPath(date) {
  if (!pathTarget || !isShown(pathTarget, layers)) return null;
  const night = nightAround(date, place);
  const key = `${pathTarget.kind}:${pathTarget.id}:${+night.sunset}:${placeKey(place)}`;
  if (pathCache.key !== key) {
    const target = pathTarget;
    const positionAt = (moment) => positionOf(target, moment, { exact: true });
    const hours = wholeHours(night.sunset, night.sunrise, place.timeZone).map(({ date: moment, hour }) => ({
      date: moment,
      ...positionAt(moment),
      label: hour % 2 === 0 ? texts.formatTime(moment, place.timeZone) : null,
    }));
    pathCache = { key, path: { points: samplePath(positionAt, night.sunset, night.sunrise), hours } };
  }
  return pathCache.path;
}

/** Whether the object's path is the one on the sky. */
const isPathOf = (object) => Boolean(pathTarget && object && pathTarget.kind === object.kind && pathTarget.id === object.id);

/** ▶ in the time control: plays the night (to sunrise) in 20 seconds; ❚❚ pauses it. */
function togglePlay() {
  if (playback) {
    stopPlaying();
    return;
  }
  const from = currentTime(timeState);
  const range = playRange(from, place);
  // From another moment (by day, it jumps to sunset): the old trails do not belong to it.
  // From where it was paused, they go on.
  if (+range.start !== +from) resetTrails(trails);
  timeState = pickTime(range.start);
  trails.recording = true;
  playback = { range, startedAt: performance.now(), refreshedAt: 0 };
  requestAnimationFrame(playFrame);
}

/** Stops the night where it is; the trails stay until the view or the time changes. */
function stopPlaying() {
  if (!playback) return;
  playback = null;
  trails.recording = false;
  timePanel.update();
  weatherPanel.update();
  tonightScreen.update();
  if (card.isOpen && selected) showCard();
}

/** One frame of the night playing. */
function playFrame(now) {
  if (!playback) return;
  const date = playTime(playback.range, now - playback.startedAt);
  timeState = pickTime(date);
  redraw();
  timePanel.update();
  // The weather summary and the card's facts, twice a second
  if (now - playback.refreshedAt > 500) {
    playback.refreshedAt = now;
    weatherPanel.update();
    if (card.isOpen && selected) showCard();
  }
  if (+date >= +playback.range.end) {
    stopPlaying();
    return;
  }
  requestAnimationFrame(playFrame);
}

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
    // During a tour (step 46) the ring goes back to the stop
    selected = tour ? tour.stops[tour.index].target : null;
    requestRedraw();
  },
  // Step 42: draws or hides its path tonight; the path stays after the card
  // closes, until it is hidden from the card or another object's is shown
  onPath() {
    if (!selected) return;
    pathTarget = isPathOf(selected) ? null : { kind: selected.kind, id: selected.id };
    showCard();
    requestRedraw();
  },
});

/** Fills the card with the selected object's facts for this moment. */
function showCard() {
  const object =
    selected.kind === "star"
      ? { kind: "star", star: starsById.get(selected.id) }
      : selected.kind === "deepsky"
        ? { kind: "deepsky", object: deepSkyById.get(selected.id) }
        : selected.kind === "satellite"
          ? { kind: "satellite", id: selected.id, record: satellitesById.get(selected.id).record }
          : { kind: "body", id: selected.id };
  const info = cardInfo(object, currentTime(timeState), place, texts, { simulated: !timeState.live });
  card.show(info, cards[cardKey(selected)] ?? null, { pathShown: isPathOf(selected) });
}

// Installing the app (step 29): a button at the bottom of the layers panel when the browser allows it
const installer = createInstaller();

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
    getLandscape: () => landscapeId,
    onLandscapeChange(id) {
      landscapeId = id;
      saveLandscapeChoice(id);
      prepareLandscape(id);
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
  },
);

/**
 * Computes everything again for another place (step 35): the sky, the
 * weather, the time bar's nights, the events, tonight's screen and the
 * open card. Far from Montevideo the landscape becomes a flat ground.
 */
function applyPlace(choice) {
  placeChoice = choice;
  savePlaceChoice(choice);
  Object.assign(place, placeLocation(choice));
  bodiesTime = 0; // the Sun, Moon and planets, computed again
  canvas.setAttribute("aria-label", texts.sky.label(placeName(texts, place)));
  prepareLandscape(landscapeId);
  forecast = undefined;
  refreshWeather();
  timePanel.update();
  weatherPanel.update();
  tonightScreen.update();
  eventsPanel.refresh();
  noticeBar.update();
  datePanel.update();
  if (card.isOpen && selected) showCard();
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
    if (request !== placeRequest) return; // Parque Rodó or Pocitos was chosen meanwhile
    placeStatus = answer.ok ? null : answer.reason;
    if (answer.ok && placeKey(placeLocation(answer.choice)) !== placeKey(place)) applyPlace(answer.choice);
    layersPanel.refresh();
  });
}

// Time control (step 23): a slider across the night, day arrows and "Ahora"
const timePanel = createTimePanel(timePanelElement, {
  texts,
  location: place,
  getState: () => timeState,
  isPlaying: () => Boolean(playback),
  onPlay: togglePlay,
  onPickDate: () => datePanel.open(), // step 45
  onChange(state, settled) {
    stopPlaying(); // the user takes the time over
    timeState = state;
    requestRedraw();
    weatherPanel.update();
    if (settled) tonightScreen.update();
    // While the slider is dragged only the sky follows; the card waits until it is let go
    if (settled && card.isOpen && selected) showCard();
  },
});

// Weather (step 30): the forecast for the hour shown, and the night hour by hour
let forecast; // from Open-Meteo, kept on the phone for an hour (undefined until it answers, null if none)
const weatherPanel = createWeatherPanel(
  { chip: document.getElementById("weather-chip"), panel: document.getElementById("weather-panel") },
  {
    texts,
    location: place,
    getForecast: () => forecast,
    getTime: () => currentTime(timeState),
    onPickTime(date) {
      stopPlaying();
      timeState = pickTime(date);
      timePanel.update();
      weatherPanel.update();
      requestRedraw();
      if (card.isOpen && selected) showCard();
    },
    // Since step 32 the summary opens tonight's screen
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

// Search (step 25): find an object by name and fly the view to it
let searchIndex = []; // filled when the stars arrive
let flight = null; // the view flying to a searched object: { from, to, start, target }

/**
 * Where an object is at the time shown (for a constellation, its center).
 * A search entry brings the star, object or constellation; a bare
 * {kind, id} (the selection) finds it by id.
 */
function whereIs(target) {
  return positionOf(target, currentTime(timeState));
}

/**
 * Where an object is at any moment. With `exact`, the Sun, Moon and planets
 * are computed for that very moment (for a path, step 42) instead of taken
 * from the positions kept for drawing.
 */
function positionOf({ kind, id, star, constellation, object, altDeg, azDeg }, date, { exact = false } = {}) {
  if (kind === "point") return { altDeg, azDeg }; // a place in the sky with nothing in it (step 46)
  star ??= kind === "star" ? starsById.get(id) : undefined;
  object ??= kind === "deepsky" ? deepSkyById.get(id) : undefined;
  constellation ??= kind === "constellation" ? constellations.find((c) => c.id === id) : undefined;
  if (kind === "star") return starToHorizontal(star, createSkyContext(date, place));
  if (kind === "deepsky") return starToHorizontal(object, createSkyContext(date, place));
  if (kind === "constellation") {
    const [raHours, decDeg] = constellation.center;
    return starToHorizontal({ raHours, decDeg }, createSkyContext(date, place));
  }
  if (kind === "satellite") {
    // SGP4 can fail (very old orbit data): then it counts as below the horizon
    return satellitePosition(satellitesById.get(id).record, date, place) ?? { altDeg: -90, azDeg: 0 };
  }
  if (exact) return bodyPosition(id, date, toObserver(place));
  return currentBodies(date).find((body) => body.id === id);
}

/** An object's name, as the search lists it (a tour's point carries its own). */
function nameOf({ kind, id, name }) {
  if (kind === "point") return name ?? "";
  return searchIndex.find((entry) => entry.kind === kind && entry.id === id)?.name ?? "";
}

// Short message after the search (like "Saturno está bajo el horizonte")
const toast = createToast(document.getElementById("toast"), {
  closeLabel: texts.search.closeMessage,
  // Above the "Apuntar" button too, when it shows: "Cuando quieras, tocá Apuntar" must not hide it
  // and above "Recorridos" (step 46), which is always there (hidden while pointing or in a tour: 0 px)
  coveredBottom: () => {
    const button = pointMode.isOn ? 0 : Math.max(pointButton.offsetHeight, toursButton.offsetHeight);
    return coveredBottom() + (button ? button + 12 : 0);
  },
});

/** One frame of the flight; at the end, the object is selected. */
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
  // layer off, everything is drawn, so there is nothing to say.
  // A meteor shower's radiant (step 31) is just a direction: no target.
  const target = flight.target;
  flight = null;
  if (!target || !layers.landscape || target.kind === "point") return;
  const { kind, id } = target;
  const position = whereIs(target);
  const hidden = kind === "constellation" ? position.altDeg < 0 : !hits.some((hit) => hit.kind === kind && hit.id === id);
  if (!hidden) return;
  const words = texts.search;
  const name = nameOf(target);
  const message = position.altDeg < 0 ? words.hiddenBelow(name) : words.hiddenBehind(name);
  toast.show(message, kind === "constellation" ? null : { label: words.openCard, run: showCard });
}

const searchPanel = createSearchPanel(
  { button: document.getElementById("search-button"), panel: document.getElementById("search-panel") },
  {
    texts,
    getIndex: () => searchIndex,
    whereIs,
    onChoose(entry) {
      flyTo(whereIs(entry), { kind: entry.kind, id: entry.id });
    },
  },
);

/**
 * Turns the view toward a position and, if there is a target, selects it
 * (showing its layer if it was hidden). Used by the search and the events.
 *
 * @param {{altDeg: number, azDeg: number}} position where to look
 * @param {{kind: string, id: string} | null} target the object to select, if any
 * @param {{fovDeg?: number, uncovered?: boolean}} [options] fovDeg: zoom to this field;
 *   uncovered: leave the object in the middle of what the bottom card does not cover (tours, step 46)
 */
function flyTo(position, target, { fovDeg = view.fovDeg, uncovered = false } = {}) {
  if (target) {
    // A hidden layer would hide the object: show it
    const layer = layerOf(target.kind);
    if (layer && !layers[layer]) {
      layers = { ...layers, [layer]: true };
      saveLayers(layers);
    }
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

// Events (step 31): the next 3 months; tapping one shows the sky at that moment.
// Their panel also has the news (step 33), in a second tab.
let showers = []; // meteor showers from the IMO calendar, loaded after the stars
let news = null; // latest news from NASA Ciencia, ESO and NOIRLab; [] if they could not load
const eventsPanel = createEventsPanel(
  { button: document.getElementById("events-button"), panel: document.getElementById("events-panel") },
  {
    texts,
    location: place,
    getSources: () => ({ showers, issRecord: satellitesById.get("iss")?.record ?? null }),
    getNews: () => news,
    onChoose(event) {
      showMoment(event.date, eventTarget(event), event);
    },
  },
);

/**
 * Shows the sky at a moment, looking toward an object (selecting it), or
 * toward a meteor shower's radiant. Used by the events (step 31) and by
 * tonight's screen (step 32).
 *
 * @param {Date} date
 * @param {{kind: string, id: string} | null} target
 * @param {object | null} event the event, for a meteor shower (target null)
 */
function showMoment(date, target, event) {
  stopPlaying();
  timeState = pickTime(date);
  timePanel.update();
  weatherPanel.update();
  if (card.isOpen) card.close();
  if (!target) {
    // Look toward the radiant, the point the meteors seem to come from
    const { raDeg, decDeg } = event.shower.radiant;
    flyTo(starToHorizontal({ raHours: raDeg / 15, decDeg }, createSkyContext(date, place)), null);
    return;
  }
  flyTo(whereIs(target), target);
}

/**
 * Back to "now", looking toward an object: for a notice about something
 * happening right now (step 34), like the ISS passing.
 */
function showLive(target) {
  stopPlaying();
  timeState = liveState();
  timePanel.update();
  weatherPanel.update();
  if (card.isOpen) card.close();
  flyTo(whereIs(target), target);
}

// Notices while the app is open (step 34): "En 12 min pasa la ISS"...
const noticeBar = createNoticeBar(document.getElementById("notice"), {
  texts,
  location: place,
  getSources: () => ({ showers, issRecord: satellitesById.get("iss")?.record ?? null }),
  onShow({ kind, event }) {
    if (kind === "now") showLive(eventTarget(event));
    else showMoment(event.date, eventTarget(event), event);
  },
});

// Tonight in 30 seconds (step 32): a welcome screen the first time each
// night, and again from the weather summary
const tonightScreen = createTonightScreen(document.getElementById("tonight-screen"), {
  texts,
  location: place,
  getSources: () => ({ forecast: forecast ?? null, showers, issRecord: satellitesById.get("iss")?.record ?? null }),
  getTime: () => currentTime(timeState),
  onChoose: ({ date, target, event }) => showMoment(date, target, event),
  onShowHours: () => weatherPanel.open(),
});

// The sky of a special date (step 45): the date of the time control opens a
// panel to pick any date from 1600 to 2400, see what happened that day in
// the sky and in the history of astronomy, and make three pictures (postal,
// chart and story) to download or share
let dayFacts = []; // what happened on each day (history.json), loaded after the stars
let dateViewMoved = false; // dragged or zoomed after going to a date: then the pictures follow the user's view
const datePanel = createDatePanel(document.getElementById("date-panel"), {
  texts,
  location: place,
  getSources: () => ({ showers, history: dayFacts }),
  getState: () => timeState,
  placeText: () => placeLabel(texts, place),
  onGo(date) {
    stopPlaying();
    timeState = pickTime(date);
    timePanel.update();
    weatherPanel.update();
    tonightScreen.update();
    // Look at the most important part of that moment's sky (the same as the pictures)
    flyTo(importantAt(date).target, null);
    dateViewMoved = false;
  },
  onChoose: ({ date, target, event }) => showMoment(date, target, event),
  onMakeImage: () => makeImages(),
});
const exportScreen = createExportScreen(document.getElementById("export-screen"), { texts });

// Guided tours (step 46, design "A", chosen by Santiago): the app goes from
// one object to the next and says why each one is worth a look. The list
// opens from "Recorridos"; the tour's card takes the place of the time
// control. The stops are chosen for the time shown or, by day, for the
// coming night (src/astro/tours.js), and the texts are in src/ui/tours/tourText.js.
const TOUR_FOV_DEG = 70; // wide enough for the Magellanic Clouds, close enough to see what is pointed at

const toursAt = (date) => buildTours({ date, location: place, stars, deepSky, constellations });
const stopName = (stop) => nameOf(stop.target);
const summaryOf = (found, date) =>
  tourSummary(found, stopName, { texts, date, timeZone: place.timeZone, latDeg: place.latDeg });

const toursPanel = createToursPanel(
  { button: toursButton, panel: document.getElementById("tours-panel") },
  {
    texts,
    getList() {
      const shown = currentTime(timeState);
      const moment = tourMoment(shown, place);
      const tours = toursAt(moment.date);
      const clock = texts.formatTime(moment.date, place.timeZone);
      const momentLine = !moment.moved
        ? null
        : timeState.live
          ? texts.tours.moment(clock)
          : texts.tours.momentOther(texts.formatDay(moment.date, place.timeZone), clock);
      return {
        tours,
        summaries: new Map(tours.map((found) => [found.id, summaryOf(found, moment.date)])),
        groupPlace: placeName(texts, place),
        momentLine,
      };
    },
    onStart: (id) => startTour(id),
  },
);

const tourCard = createTourCard(tourCardElement, {
  texts,
  onPrevious: () => goToStop(tour.index - 1),
  onNext: () => goToStop(tour.index + 1),
  onCard() {
    const { target } = tour.stops[tour.index];
    selected = { kind: target.kind, id: target.id };
    showCard();
  },
  onExit() {
    tour = null;
    selected = null;
    if (card.isOpen) card.close();
    timePanel.update();
    requestRedraw();
  },
});

/** Starts a tour: at night now, by day the coming night (the sky moves to that time). */
async function startTour(id) {
  stopPlaying();
  const moment = tourMoment(currentTime(timeState), place);
  const found = toursAt(moment.date).find((candidate) => candidate.id === id);
  if (!found || found.stops.length < 2) return;
  if (moment.moved) {
    timeState = pickTime(moment.date);
    timePanel.update();
    weatherPanel.update();
  }
  const name = summaryOf(found, moment.date).name;
  // A point in the sky (the celestial pole) carries its name, for the ring
  const stops = found.stops.map((stop, index) =>
    stop.target.kind === "point"
      ? { ...stop, target: { ...stop.target, name: texts.tours.pole[stop.hemisphere].titles[index] } }
      : stop,
  );
  await tourCard.open();
  tour = { id, name, stops, index: 0 };
  goToStop(0);
}

/** The card's texts for the stop, at the time shown. */
function showStop() {
  const stop = tour.stops[tour.index];
  const date = currentTime(timeState);
  const text = stopText(tour, stop, positionOf(stop.target, date), {
    texts,
    date,
    location: place,
    cards,
    starsById,
    deepSkyById,
    simulated: !timeState.live,
  });
  tourCard.show({ name: tour.name, index: tour.index, total: tour.stops.length, ...text });
}

/** Shows a stop and flies there; the object ends up above the card. */
function goToStop(index) {
  if (!tour || index < 0 || index >= tour.stops.length) return;
  tour.index = index;
  if (card.isOpen) card.close();
  showStop();
  const { target } = tour.stops[index];
  flyTo(positionOf(target, currentTime(timeState)), target, { fovDeg: TOUR_FOV_DEG, uncovered: true });
}

/** What goes in the middle of the pictures at a moment (exportTarget.js), and the bodies then. */
function importantAt(date) {
  const bodiesThen = solarSystemPositions(date, place);
  const sky = createSkyContext(date, place);
  const centers = constellations
    .filter((c) => FAMOUS.includes(c.id))
    .map((c) => ({ id: c.id, ...starToHorizontal({ raHours: c.center[0], decDeg: c.center[1] }, sky) }));
  const halfDay = 12 * 3_600_000;
  const events = eclipseEvents(new Date(date - halfDay), new Date(+date + halfDay), place);
  return { target: importantTarget({ date, bodies: bodiesThen, events, constellations: centers }), bodies: bodiesThen };
}

function makeImages() {
  const date = currentTime(timeState);
  const userView = dateViewMoved && view ? { ...view } : null;
  const title = texts.exportImage.title(texts.specialDate.plainDate(date, place.timeZone));
  exportScreen.open({ title, make: () => buildImages(date, userView) });
}

let logoImage = null;
function loadLogo() {
  logoImage ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = `${import.meta.env.BASE_URL}favicon.svg`;
  });
  return logoImage;
}

/** The three pictures, as JPEG files. */
async function buildImages(date, userView) {
  await Promise.all(
    ['700 64px "Inter Variable"', '400 28px "Inter Variable"', '400 26px "JetBrains Mono Variable"'].map((font) =>
      document.fonts.load(font).catch(() => null),
    ),
  );
  const [logo, found] = await Promise.all([loadLogo(), findPlaceName({ ...place }, texts)]);
  const { target, bodies: bodiesThen } = importantAt(date);
  const center = userView ?? target;
  const content = exportContent(date, target, userView, bodiesThen, found, logo);
  const images = [];
  for (const format of EXPORT_FORMATS) {
    const picture = Object.assign(document.createElement("canvas"), { width: format.width, height: format.height });
    drawExport(picture.getContext("2d"), format.id, content, (ctx, box, kind) =>
      drawExportSky(ctx, box, kind, { date, bodies: bodiesThen, center, userView }),
    );
    const blob = await new Promise((resolve) => picture.toBlob(resolve, "image/jpeg", 0.92));
    images.push({ id: format.id, blob, fileName: texts.exportImage.fileName(isoDay(date, place.timeZone), format.id) });
  }
  return {
    images,
    shareText: texts.exportImage.shareText(content.date, found.name),
    credit: found.source === "osm" ? texts.exportImage.placeCredit : null,
  };
}

/**
 * The chart is clean (asked by Santiago twice): only the brightest stars,
 * no names but those of the 3 brightest things up in the sky then.
 */
const CHART_MAX_MAG = 3;
const CHART_NAMES = 3;
const clampTo = (value, min, max) => Math.min(max, Math.max(min, value));

/** Draws the sky of the moment inside a picture's box, in the normal colors. */
function drawExportSky(ctx, box, kind, { date, bodies: bodiesThen, center, userView }) {
  const scale = SKY_SCALE[kind];
  const size = { width: box.width / scale, height: box.height / scale };
  const sky = Object.assign(document.createElement("canvas"), { width: Math.round(box.width), height: Math.round(box.height) });
  const skyCtx = sky.getContext("2d");
  skyCtx.setTransform(scale, 0, 0, scale, 0, 0);
  const chart = kind === "chart";
  const story = kind === "story";
  const exportView = chart
    ? { azDeg: 180, altDeg: 90, fovDeg: 180 } // the whole sky, north at the top
    : {
        azDeg: center.azDeg,
        altDeg: clampTo(center.altDeg, story ? 30 : 25, 65),
        fovDeg: userView ? clampTo(userView.fovDeg * (story ? 1.1 : 1), 30, 110) : story ? 80 : 72,
      };
  // Always the night sky, also by day (asked by Santiago): the pictures are
  // about the stars, and the daylight sky would hide them
  const exportLayers = {
    ...ALL_LAYERS,
    satellites: false,
    deepsky: !chart,
    milkyWay: !chart, // step 47; the round chart stays clean
    landscape: !chart,
    skyColor: false,
    names: !chart,
  };
  const exportHits = drawSky(skyCtx, size, {
    stars: chart ? stars.filter((star) => star.mag <= CHART_MAX_MAG) : stars,
    bodies: chart ? bodiesThen.filter((body) => !FAINT_PLANET_IDS.includes(body.id)) : bodiesThen,
    date,
    observer: place,
    view: exportView,
    style: SKY_STYLE,
    texts,
    selected: null,
    selectedPosition: null,
    layers: exportLayers,
    constellations,
    deepSky,
    milkyWay,
    satellites: [],
    landscape: exportLayers.landscape ? currentLandscape(SKY_STYLE, 0) : null,
    path: null,
    trails: null,
    constellationNames: !chart,
  });
  if (chart) drawBrightestNames(skyCtx, size, exportHits);
  ctx.drawImage(sky, box.x, box.y, box.width, box.height);
}

/**
 * The round chart names only the 3 brightest things above the horizon (the
 * Sun, the Moon, planets or stars), a little bigger than usual.
 */
function drawBrightestNames(ctx, size, hits) {
  const r = size.width / 2;
  const up = (hit) => Math.hypot(hit.x - r, hit.y - r) < r - 2; // inside the circle: above the horizon
  const brightest = hits
    .filter((hit) => (hit.kind === "star" || hit.kind === "body") && hit.name && up(hit))
    .sort((a, b) => a.mag - b.mag)
    .slice(0, CHART_NAMES);
  ctx.save();
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = "#E8EAF2";
  ctx.textBaseline = "middle";
  const gap = SKY_STYLE.bodies.label.gap;
  const height = 15;
  const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const inside = (b) => b.x > 2 && b.x + b.w < 2 * r - 2 && Math.hypot(b.x + b.w / 2 - r, b.y + b.h / 2 - r) < r - 6;
  // The objects themselves are taken; each name tries right, left, above and below
  const taken = brightest.map(({ x, y, radius }) => ({ x: x - radius - 1, y: y - radius - 1, w: 2 * radius + 2, h: 2 * radius + 2 }));
  for (const hit of brightest) {
    const w = ctx.measureText(hit.name).width;
    const { x, y, radius } = hit;
    const spots = [
      { x: x + radius + gap, y: y - height / 2 },
      { x: x - radius - gap - w, y: y - height / 2 },
      { x: x - w / 2, y: y - radius - gap - height },
      { x: x - w / 2, y: y + radius + gap },
    ].map((spot) => ({ ...spot, w, h: height }));
    const spot = spots.find((b) => inside(b) && !taken.some((t) => overlaps(b, t)));
    if (!spot) continue;
    taken.push(spot);
    ctx.fillText(hit.name, spot.x, spot.y + height / 2);
  }
  ctx.restore();
}

/** The words of the pictures. */
function exportContent(date, target, userView, bodiesThen, found, logo) {
  const e = texts.exportImage;
  const tz = place.timeZone;
  const direction = (azDeg) => texts.directions[compassIndex(azDeg)];
  const body = (id) => bodiesThen.find((b) => b.id === id);
  const near = () => {
    if (target.ids.length < 2) return "";
    const [a, b] = target.ids.map(body);
    return ` · ${e.near(texts.bodies[b.id], texts.formatNumber(Math.round(separationDeg(a, b)), 0))}`;
  };
  let what;
  if (userView) what = e.toward(direction(userView.azDeg));
  else if (target.reason === "eclipse") what = e.eclipse[target.ids[0] === "Sun" ? "solarEclipse" : "lunarEclipse"];
  else if (target.reason === "moon") {
    const moon = body("Moon");
    const later = bodyPosition("Moon", new Date(+date + 3_600_000), toObserver(place)).phaseFraction;
    const pct = texts.formatNumber(Math.round(moon.phaseFraction * 100), 0);
    what = e.moon(later > moon.phaseFraction, pct, direction(moon.azDeg)) + near();
  } else if (target.reason === "planet") {
    const main = body(target.ids[0]);
    what = e.body(texts.bodies[main.id], direction(main.azDeg)) + near();
  } else if (target.reason === "constellation") {
    const name = texts.constellations[target.ids[0]];
    what = e.constellation(name.charAt(0).toUpperCase() + name.slice(1));
  } else what = e.toward(direction(target.azDeg));

  const facts = historyFor(dayFacts, date, tz);
  const exact = facts.exact[0];
  const other = facts.sameDay.at(-1); // the most recent one
  let historyLine = null;
  if (exact) historyLine = { title: exact.title, text: exact.text, line: e.thatDay(exact.title) };
  else if (other) {
    const title = e.otherYear(Number(other.date.slice(0, 4)), other.title);
    historyLine = { title, text: other.text, line: title };
  }
  const parts = zonedParts(date, tz);
  const pad = (value) => String(value).padStart(2, "0");
  return {
    date: texts.specialDate.plainDate(date, tz),
    weekday: date.toLocaleDateString(texts.locale, { timeZone: tz, weekday: "long" }),
    time: texts.formatTime(date, tz),
    place: found.name,
    coords: texts.place.coords(place.latDeg, place.lonDeg),
    skyOf: e.skyOf(found.name),
    what,
    history: historyLine,
    specialDate: e.specialDate,
    shortDate: `${pad(parts.day)} · ${pad(parts.month)} · ${parts.year}`,
    logo,
    brand: e.brand,
  };
}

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
    } else {
      // Tapping empty sky closes whatever panel is open; the card's onClose clears the selection
      // (a constellation chosen in the search has no card: clear it here)
      if (selected?.kind === "constellation" && !tour) selected = null;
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

stars = await loadStars();
starsById = new Map(stars.map((star) => [star.id, star]));
const bodyIds = BODY_IDS.map((id) => ({ id }));
searchIndex = buildSearchIndex(stars, bodyIds, texts);
redraw();

// Constellations (step 24) and deep-sky objects (step 26) come after the
// stars: the sky never waits for them
const rebuildSearch = () => {
  searchIndex = buildSearchIndex(stars, bodyIds, texts, constellations, deepSky, satellites);
};
loadConstellations().then((loaded) => {
  constellations = loaded;
  rebuildSearch();
  requestRedraw();
});
loadDeepSky().then((loaded) => {
  deepSky = loaded;
  deepSkyById = new Map(deepSky.map((object) => [object.id, object]));
  rebuildSearch();
  requestRedraw();
});
// The Milky Way (step 47): without it the sky just has no glow
loadMilkyWay()
  .then((loaded) => {
    milkyWay = loaded;
    requestRedraw();
  })
  .catch(() => {});

// The city's lights (step 48): without the map, the "Cielo de ciudad" button just changes nothing
loadLightMap()
  .then((loaded) => {
    lightMap = loaded;
    layersPanel.refresh();
    requestRedraw();
  })
  .catch(() => {});

// The weather (step 30) comes after the stars too; asked again every hour
const weatherLoaded = refreshWeather();

// Meteor showers for the events panel (step 31)
const meteorsLoaded = loadMeteors().then((loaded) => {
  showers = loaded;
});

// What happened on each day, for the date panel (step 45)
loadHistory()
  .then((loaded) => {
    dayFacts = loaded;
    datePanel.update();
  })
  .catch(() => {
    // Without it the date panel says nothing happened; the rest works
  });

// News for the events panel (step 33)
loadNews()
  .catch(() => [])
  .then((loaded) => {
    news = loaded;
    eventsPanel.refresh();
  });

// Satellites (step 27) come after the stars too
const satellitesLoaded = loadSatellites().then((loaded) => {
  satellites = loaded;
  satellitesById = new Map(satellites.map((satellite) => [satellite.id, satellite]));
  rebuildSearch();
  requestRedraw();
});

// Tonight in 30 seconds (step 32): the first time the app is opened each
// night, once the forecast, the meteor showers and the ISS have arrived
// (or failed). Not if the user is already using the sky by then.
Promise.allSettled([weatherLoaded, meteorsLoaded, satellitesLoaded]).then(() => {
  noticeBar.update(); // the ISS and the meteor showers have arrived
  const { sunset } = nightAround(new Date(), place);
  const busy = userMoved || card.isOpen || layersPanel.isOpen || searchPanel.isOpen || weatherPanel.isOpen || eventsPanel.isOpen;
  if (!busy && isNewNight(sunset)) {
    markNightSeen(sunset);
    tonightScreen.open();
  }
  // The first night on a phone, the invitation to point it (under tonight's
  // screen, if it just opened: it shows when that one closes)
  const invite = shouldInvite({
    canPoint: canPoint(),
    done: inviteDone(),
    live: timeState.live,
    sunAltDeg: bodyPosition("Sun", new Date(), toObserver(place)).altDeg,
    busy: busy || pointMode.isOn,
  });
  if (invite) {
    pointInvite.show();
    requestRedraw(); // places it above the time control
  }
});

// The 3D landscape comes after the stars: the sky never waits for it
prepareLandscape(landscapeId);

// Every time the app opens it asks the GPS (asked by Santiago on 13/12): the
// sky starts where it was last time (the GPS place kept then, or the FING)
// and moves to the phone's place when the GPS answers. The browser asks for
// the permission the first time; if it is refused or there is no signal, the
// sky stays at the FING and the layers panel says why.
askGps();

// Card content is not needed to draw the sky: load it afterwards, and
// refresh the card if one was opened before it arrived.
loadCards().then((loaded) => {
  cards = loaded;
  if (card.isOpen && selected) showCard();
  if (tour) showStop();
});

// Canvas text (cardinal points, names) only uses Inter once it has loaded:
// load it, then draw again.
document.fonts.load(`600 15px ${FONT}`).then(requestRedraw);

// The sky turns about 0.25° per minute: while showing "now", redraw once a
// minute to follow it, and update the clock and the card's facts ("altitude now").
setInterval(() => {
  if (forecast && Date.now() - forecast.fetchedAt > REFRESH_MS) refreshWeather();
  if (!timeState.live) return;
  requestRedraw();
  timePanel.update();
  weatherPanel.update();
  if (card.isOpen && selected) showCard();
  if (tour) showStop();
}, 60_000);

// A satellite crosses the whole sky in a few minutes (the ISS moves about
// half a degree per second): while one is above the horizon and the sky
// shows "now", redraw every second so it moves smoothly, and refresh its
// card every 5 seconds.
let satelliteTicks = 0;
setInterval(() => {
  if (!timeState.live || !layers.satellites || satellites.length === 0) return;
  const now = new Date();
  const anyUp = satellites.some(({ record }) => (satellitePosition(record, now, place)?.altDeg ?? -90) > -1);
  if (anyUp) requestRedraw();
  satelliteTicks += 1;
  if (satelliteTicks % 5 === 0 && card.isOpen && selected?.kind === "satellite") showCard();
}, 1_000);

// Offline use (step 29): the service worker (dist/sw.js, written when the
// app is built) keeps the app on the phone. Only in the published app:
// while developing, files change all the time and must not be kept.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  const register = () =>
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Not available (for example, private browsing): the app works online as before
    });
  // This code runs after the stars have loaded (the "await" above): with a
  // slow connection the page has usually finished loading by then, and its
  // "load" event will not come again. Waiting for it only if it has not
  // happened yet keeps the worker's downloads from slowing the first sky.
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register);
}


