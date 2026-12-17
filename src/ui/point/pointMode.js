/**
 * Step 44 (option C, chosen by Santiago): point the phone at the sky.
 *
 * A button at the bottom right, "Apuntar" with a viewfinder and a star
 * (changed on 16/12 at Santiago's request: the round icon alone did not say
 * what it did), starts it; the first night, an invitation offers it
 * (src/ui/point/pointInvite.js). The
 * sky then follows the phone with its compass and tilt sensors. It starts
 * over the app's drawing (with the landscape), and "Dibujo | Cámara" at the
 * bottom puts the camera behind the stars instead. "Ajustar" fixes the
 * compass: the finger drags the drawing until it sits on the real sky
 * (with the camera on, so both can be seen). Tapping an object opens its
 * card, as always. X or "back" leaves.
 *
 * The math is in src/ui/point/orientation.js; this file talks to the browser:
 * sensors, camera, history and the buttons over the sky.
 */

import { RAD_TO_DEG } from "../../astro/angles.js";
import { magneticDeclinationDeg } from "../../astro/magnetic.js";
import { screenScale } from "../../render/projection.js";
import {
  cameraFovDeg,
  deviceVectors,
  directionName,
  dragCorrection,
  iosAlphaOffsetDeg,
  pointedView,
  smoothVectors,
  vectorsToView,
} from "./orientation.js";
import { pickObject } from "../sky/picking.js";
import { closeOpenSheet } from "../sheet.js";

/** Field of view over the drawing when pointing starts (pinch to change it). */
export const POINT_FOV_DEG = 70;
const MIN_POINT_FOV_DEG = 20;
const MAX_POINT_FOV_DEG = 120;

/** Without a single reading after this long, the phone has no sensors (or a computer). */
const NO_SENSOR_MS = 3000;

/** How close to the middle (CSS px) an object must be to be named under the circle. */
const CENTER_RADIUS_PX = 30;

const svg = (paths, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

/** A camera viewfinder with a star in it: "point at a star and see its name". */
export const pointIcon = (size) =>
  svg(
    '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M12 7.5l1.3 3.1 3.2.3-2.4 2.2.7 3.3-2.8-1.7-2.8 1.7.7-3.3-2.4-2.2 3.2-.3z"/>',
    size,
  );

const ICONS = {
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  adjust: svg('<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>', 18),
  drawing: svg('<path d="M12 3l2.2 5.5L20 9l-4.5 3.8L17 19l-5-3.2L7 19l1.5-6.2L4 9l5.8-.5z"/>', 16),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 16),
};

/**
 * Whether this device can point: a touch screen whose browser knows the
 * orientation sensors. Computers (mouse) never get the button.
 */
export function canPoint(win = globalThis.window) {
  return Boolean(win && "DeviceOrientationEvent" in win && win.matchMedia?.("(pointer: coarse)").matches);
}

/**
 * @param {object} elements
 * @param {HTMLButtonElement} elements.button "Apuntar", over the sky
 * @param {HTMLElement} elements.hud empty container for what shows while pointing
 * @param {HTMLVideoElement} elements.video the camera's picture, behind the sky
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {{latDeg: number, lonDeg: number}} options.location the place (its fields change with the GPS)
 * @param {() => void} options.onEnter pointing starts: stop the night playing, show "now"
 * @param {() => void} options.onExit pointing ends
 * @param {() => void} options.onChange the view changed: draw again
 * @param {(text: string) => void} options.onMessage a short message (the toast)
 */
export function createPointMode({ button, hud, video }, { texts, location, onEnter, onExit, onChange, onMessage }) {
  const words = texts.pointing;
  button.innerHTML = `${pointIcon(22)}<span>${words.buttonShort}</span>`;
  button.setAttribute("aria-label", words.button);
  button.hidden = !canPoint();

  hud.innerHTML = `
    <div class="point-top">
      <button class="fab point-close" type="button" data-action="exit" aria-label="${words.close}">${ICONS.close}</button>
      <div class="point-heading" role="status"><strong></strong><span></span></div>
      <button class="fab point-adjust" type="button" data-action="adjust">${ICONS.adjust}<span>${words.adjust}</span></button>
    </div>
    <p class="point-prompt" hidden></p>
    <div class="point-reticle" aria-hidden="true"></div>
    <div class="point-center" aria-label="${words.centerLabel}"></div>
    <div class="point-bottom">
      <p class="point-hint"></p>
      <div class="point-modes" role="radiogroup" aria-label="${words.modesLabel}">
        <button type="button" role="radio" data-mode="drawing">${ICONS.drawing}<span>${words.modes.drawing}</span></button>
        <button type="button" role="radio" data-mode="camera">${ICONS.camera}<span>${words.modes.camera}</span></button>
      </div>
      <button class="point-done" type="button" data-action="done" hidden>${words.done}</button>
    </div>`;
  const parts = {
    heading: hud.querySelector(".point-heading strong"),
    altitude: hud.querySelector(".point-heading span"),
    headingBox: hud.querySelector(".point-heading"),
    prompt: hud.querySelector(".point-prompt"),
    center: hud.querySelector(".point-center"),
    hint: hud.querySelector(".point-hint"),
    modes: hud.querySelector(".point-modes"),
    done: hud.querySelector(".point-done"),
    adjust: hud.querySelector(".point-adjust"),
    bottom: hud.querySelector(".point-bottom"),
  };
  hud.hidden = true;
  video.hidden = true;
  // The camera's field of view depends on its picture's size, known once it starts
  video.addEventListener("loadedmetadata", () => onChange());
  video.addEventListener("resize", () => onChange());

  // Kept while the page is open: the compass error found with "Ajustar"
  let correction = { azDeg: 0, altDeg: 0 };
  let adjusted = false; // "Ajustar" was used: no more "tocá Ajustar" hints

  const state = {
    on: false,
    vectors: null, // smoothed directions of the camera and the screen's right edge
    lastReadingMs: 0,
    noNorth: false, // the browser gives no north (relative angles only)
    iosOffsetDeg: null,
    camera: false,
    stream: null,
    cameraWanted: false, // the camera was on when the page was hidden
    adjusting: false,
    cameraBeforeAdjusting: false,
    drawingFovDeg: POINT_FOV_DEG,
    sensorTimer: null,
  };
  const eventName = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";

  function onReading(event) {
    if (event.alpha == null || event.beta == null || event.gamma == null) return;
    let alphaDeg = event.alpha;
    if (event.type === "deviceorientation" && !event.absolute) {
      if (typeof event.webkitCompassHeading === "number") {
        // iPhone: alpha starts anywhere; the compass heading says where north is
        const offset = iosAlphaOffsetDeg(event.alpha, event.webkitCompassHeading);
        if (state.iosOffsetDeg === null) state.iosOffsetDeg = offset;
        else state.iosOffsetDeg += 0.05 * (((offset - state.iosOffsetDeg + 540) % 360) - 180);
        alphaDeg += state.iosOffsetDeg;
      } else {
        state.noNorth = true;
      }
    }
    const screenAngleDeg = screen.orientation?.angle ?? window.orientation ?? 0;
    const reading = deviceVectors({ alphaDeg, betaDeg: event.beta, gammaDeg: event.gamma }, screenAngleDeg);
    const now = event.timeStamp || performance.now();
    state.vectors = smoothVectors(state.vectors, reading, now - state.lastReadingMs);
    state.lastReadingMs = now;
    onChange();
  }

  /** The declination here and now, east positive; 0 where it is not known. */
  const declination = () => magneticDeclinationDeg(location, new Date());

  /** Field of view across the screen: the camera's, or the one chosen by pinching. */
  function fovDeg(size) {
    if (state.camera && video.videoWidth > 0) {
      return cameraFovDeg({ width: video.videoWidth, height: video.videoHeight }, size);
    }
    return state.drawingFovDeg;
  }

  /** Where the phone points, as a view of the sky, or null before the first reading. */
  function view(size) {
    if (!state.vectors) return null;
    const sensed = vectorsToView(state.vectors);
    return pointedView(sensed, { declinationDeg: declination() ?? 0, ...correction }, fovDeg(size));
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      onMessage(words.noCamera);
      return false;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    } catch (error) {
      onMessage(error?.name === "NotAllowedError" ? words.cameraDenied : words.noCamera);
      return false;
    }
    if (!state.on) {
      stream.getTracks().forEach((track) => track.stop()); // left meanwhile
      return false;
    }
    state.stream = stream;
    video.srcObject = stream;
    video.hidden = false;
    video.play().catch(() => {
      // Some browsers refuse to play without a tap; the picture stays still
    });
    state.camera = true;
    document.body.classList.add("pointing-camera");
    renderHud();
    onChange();
    return true;
  }

  function stopCamera() {
    state.stream?.getTracks().forEach((track) => track.stop());
    state.stream = null;
    video.srcObject = null;
    video.hidden = true;
    state.camera = false;
    document.body.classList.remove("pointing-camera");
  }

  async function enter() {
    // iPhones (and newer Chrome) ask for the motion sensors' permission, and only
    // right after a tap. A "no" is not the end: if readings come anyway, they are used;
    // if none come, the message says it was the permission
    let refused = false;
    const ask = window.DeviceOrientationEvent?.requestPermission;
    if (typeof ask === "function") {
      try {
        refused = (await ask.call(window.DeviceOrientationEvent)) !== "granted";
      } catch {
        refused = true;
      }
    }
    await closeOpenSheet();
    Object.assign(state, { on: true, vectors: null, lastReadingMs: 0, noNorth: false, iosOffsetDeg: null, adjusting: false });
    history.pushState({ astereonPointing: true }, "");
    window.addEventListener(eventName, onReading);
    document.body.classList.add("pointing");
    hud.hidden = false;
    onEnter();
    renderHud();
    clearTimeout(state.sensorTimer);
    state.sensorTimer = setTimeout(() => {
      if (state.on && !state.vectors) {
        exit();
        onMessage(refused ? words.sensorDenied : words.noSensor);
      }
    }, NO_SENSOR_MS);
    onChange();
  }

  /**
   * Leaves by going back in history. A card open over the sky is one step
   * more: back closes it first, and the popstate below goes back once more.
   */
  let leaving = false;
  function exit() {
    if (!state.on) return;
    if (history.state?.astereonSheet || history.state?.astereonPointing) {
      leaving = true;
      history.back();
    } else {
      finishExit();
    }
  }

  function finishExit() {
    if (!state.on) return;
    state.on = false;
    state.adjusting = false;
    clearTimeout(state.sensorTimer);
    window.removeEventListener(eventName, onReading);
    stopCamera();
    document.body.classList.remove("pointing");
    hud.hidden = true;
    onExit();
  }

  // "Back" (or X) leaves pointing; back from a card opened while pointing only closes the card
  window.addEventListener("popstate", (event) => {
    if (!state.on) return;
    if (!event.state?.astereonPointing) {
      leaving = false;
      finishExit();
    } else if (leaving) {
      history.back(); // the card closed; now leave pointing too
    }
  });

  // The camera stops when the app goes to the background, and comes back with it
  document.addEventListener("visibilitychange", () => {
    if (!state.on) return;
    if (document.hidden && state.camera) {
      state.cameraWanted = true;
      stopCamera();
      renderHud();
    } else if (!document.hidden && state.cameraWanted) {
      state.cameraWanted = false;
      startCamera();
    }
  });

  async function chooseMode(mode) {
    if (mode === "camera" && !state.camera) await startCamera();
    if (mode === "drawing" && state.camera) stopCamera();
    renderHud();
    onChange();
  }

  /** "Ajustar": with the camera, so the drawing can be put on the real sky. */
  async function startAdjusting() {
    state.cameraBeforeAdjusting = state.camera;
    state.adjusting = true;
    renderHud();
    if (!state.camera) await startCamera();
    renderHud();
  }

  function finishAdjusting() {
    state.adjusting = false;
    adjusted = true;
    if (!state.cameraBeforeAdjusting && state.camera) stopCamera();
    renderHud();
    onChange();
    onMessage(words.adjusted(Math.round(Math.abs(correction.azDeg))));
  }

  hud.addEventListener("click", (event) => {
    const target = event.target.closest("[data-action], [data-mode]");
    if (!target) return;
    if (target.dataset.mode) chooseMode(target.dataset.mode);
    else if (target.dataset.action === "exit") exit();
    else if (target.dataset.action === "adjust") startAdjusting();
    else if (target.dataset.action === "done") finishAdjusting();
  });
  button.addEventListener("click", () => enter());

  /** The buttons and texts over the sky, for the current state. */
  function renderHud() {
    parts.modes.querySelectorAll("[data-mode]").forEach((modeButton) => {
      const checked = (modeButton.dataset.mode === "camera") === state.camera;
      modeButton.setAttribute("aria-checked", String(checked));
    });
    parts.modes.hidden = state.adjusting;
    parts.done.hidden = !state.adjusting;
    parts.adjust.hidden = state.adjusting;
    parts.prompt.hidden = !state.adjusting;
    parts.prompt.textContent = state.camera ? words.adjusting : words.adjustingNoCamera;
    let hint = state.camera ? words.hintCamera : words.hint;
    if (!state.vectors) hint = words.waiting;
    else if (!adjusted && state.noNorth) hint = words.noNorth;
    else if (!adjusted && declination() === null) hint = words.farAway;
    parts.hint.hidden = state.adjusting;
    if (parts.hint.textContent !== hint) parts.hint.textContent = hint;
  }

  /**
   * After each frame: where the phone points (at the top) and the name of
   * what is in the circle in the middle.
   *
   * @param {Array} hits from drawSky()
   * @param {{width: number, height: number}} size
   * @param {{azDeg: number, altDeg: number} | null} shown the view drawn
   * @param {number} maxStarMag faintest star that can be picked at this zoom
   */
  function update(hits, size, shown, maxStarMag) {
    if (!state.on) return;
    renderHud();
    if (!shown || !state.vectors) {
      parts.headingBox.hidden = true;
      parts.center.textContent = "";
      return;
    }
    parts.headingBox.hidden = false;
    const direction = directionName(shown.azDeg, words.directions);
    const az = Math.round(shown.azDeg) % 360;
    const alt = Math.round(shown.altDeg);
    const heading = words.azimuth(direction, az);
    const altitude = words.altitude(alt);
    if (parts.heading.textContent !== heading) parts.heading.textContent = heading;
    if (parts.altitude.textContent !== altitude) parts.altitude.textContent = altitude;
    parts.headingBox.setAttribute("aria-label", words.headingLabel(direction, az, alt));
    const middle = { x: size.width / 2, y: size.height / 2 };
    const hit = state.adjusting ? null : pickObject(hits, middle, { touchRadius: CENTER_RADIUS_PX, maxStarMag });
    const name = hit?.name ?? "";
    if (parts.center.textContent !== name) parts.center.textContent = name;
  }

  return {
    get isOn() {
      return state.on;
    },
    /** The camera is behind the sky: draw it transparent. */
    get camera() {
      return state.camera;
    },
    get adjusting() {
      return state.adjusting;
    },
    /** Starts pointing, as the button does (the invitation's "Probar"). */
    enter,
    view,
    update,
    exit,
    /** A finger drag: while adjusting, it moves the drawing onto the real sky. */
    drag(dx, dy, size) {
      const shown = view(size);
      if (!state.adjusting || !shown) return;
      const degPerPixel = RAD_TO_DEG / screenScale(size.width, shown.fovDeg);
      correction = dragCorrection(correction, dx, dy, degPerPixel, shown.rollDeg);
      onChange();
    },
    /** Pinch: over the drawing it zooms; over the camera the size is the camera's. */
    zoom(factor) {
      if (state.camera) return;
      state.drawingFovDeg = Math.min(Math.max(state.drawingFovDeg / factor, MIN_POINT_FOV_DEG), MAX_POINT_FOV_DEG);
      onChange();
    },
    /** Height of the buttons at the bottom, for messages to stay above them. */
    coveredBottom() {
      return window.innerHeight - parts.bottom.getBoundingClientRect().top;
    },
  };
}
