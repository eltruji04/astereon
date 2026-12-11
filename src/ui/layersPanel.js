/**
 * The layers button and panel. Design "B" chosen in step 18: a list with
 * one switch per layer and a short description under each name.
 * On phones the panel slides up from the bottom, like the object card;
 * on computers it opens below the button.
 * Since step 19 it also holds the red night mode switch, below the layers
 * (design "B" of step 19), and since step 28 two buttons under "Paisaje"
 * to choose the place: Parque Rodó or Pocitos. Since step 29, a last row
 * "Instalar Astereon" when the browser can install the app.
 * Since step 35, a "Lugar" row after the night mode: two buttons,
 * Montevideo or "Mi ubicación" (the GPS), with the coordinates and an
 * "Actualizar" button under them. Far from Montevideo the landscape is a
 * flat ground: the two landscape buttons go away and its description says so.
 * Since step 36, a "Color del cielo" switch after the landscape (it is
 * saved with the layers): the sky's color by the Sun's altitude.
 */

import { FING, distanceKm } from "../astro/location.js";
import { LANDSCAPE_IDS } from "./landscapeChoice.js";
import { LAYER_IDS } from "./layers.js";
import { hasLandscape } from "./placeChoice.js";
import { createSheet } from "./sheet.js";

const LAYERS_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/></svg>';
const INSTALL_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/**
 * @param {object} elements
 * @param {HTMLButtonElement} elements.button the button that opens the panel
 * @param {HTMLElement} elements.panel empty container for the panel
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {() => object} options.getLayers the layers shown now
 * @param {(layers: object) => void} options.onChange a layer switch was flipped
 * @param {() => string} options.getLandscape the landscape chosen now ("fing" or "pocitos")
 * @param {(id: string) => void} options.onLandscapeChange another landscape was chosen
 * @param {ReturnType<import("./install.js").createInstaller>} [options.installer] installing the app
 * @param {() => boolean} options.getNight whether night mode is on
 * @param {(on: boolean) => void} options.onNightChange the night mode switch was flipped
 * @param {() => {location: object, status: null | "searching" | string}} options.getPlace
 *   where the sky is computed from now (src/ui/placeChoice.js), and what the GPS is doing:
 *   searching, an error reason (texts.layers.place.errors) or nothing
 * @param {(id: "montevideo" | "gps") => void} options.onPlaceChoose a place button was tapped
 * @param {() => void} options.onPlaceRefresh "Actualizar" was tapped (ask the GPS again)
 * @returns {{close: () => void, readonly isOpen: boolean}}
 */
export function createLayersPanel(
  { button, panel },
  {
    texts,
    getLayers,
    onChange,
    getLandscape,
    onLandscapeChange,
    installer,
    getNight,
    onNightChange,
    getPlace,
    onPlaceChoose,
    onPlaceRefresh,
  },
) {
  const t = texts.layers;
  button.innerHTML = `${LAYERS_ICON}<span class="fab-label">${t.button}</span>`;
  button.setAttribute("aria-label", t.button);
  button.setAttribute("aria-haspopup", "dialog");
  panel.setAttribute("aria-labelledby", "layers-title");

  const sheet = createSheet(panel, {
    id: "layers",
    onClose: () => button.setAttribute("aria-expanded", "false"),
  });

  const row = (attribute, on, { name, description }) => `
    <button class="layer-row" type="button" role="switch" aria-checked="${on}" ${attribute}>
      <span class="layer-text">
        <span class="layer-name">${name}</span>
        <span class="layer-description">${description}</span>
      </span>
      <span class="switch" aria-hidden="true"><span></span></span>
    </button>`;

  /** Two buttons under "Paisaje": one per place, the chosen one highlighted. */
  const places = () => {
    // Far from Montevideo there is no rambla to choose: a flat ground (step 35)
    if (!hasLandscape(getPlace().location)) return "";
    const chosen = getLandscape();
    const buttons = LANDSCAPE_IDS.map(
      (id) =>
        `<button class="place-option" type="button" role="radio" aria-checked="${id === chosen}" data-place="${id}">${t.places[id]}</button>`,
    ).join("");
    return `<div class="place-choice" role="radiogroup" aria-label="${t.placesLabel}">${buttons}</div>`;
  };

  /** "Lugar" (step 35): where the sky is computed from, and what the GPS says. */
  const placeRows = () => {
    const p = t.place;
    const { location, status } = getPlace();
    const chosen = location.id ?? "montevideo";
    const buttons = ["montevideo", "gps"]
      .map(
        (id) =>
          `<button class="place-option" type="button" role="radio" aria-checked="${id === chosen}" data-location="${id}">${p.options[id]}</button>`,
      )
      .join("");
    let line;
    if (status === "searching") line = p.searching;
    else if (status) line = p.errors[status];
    else if (chosen === "gps") {
      const km = Math.round(distanceKm(location, FING));
      line = `${p.here(texts.place.coords(location.latDeg, location.lonDeg), km)}
        <button class="place-refresh" type="button" data-action="refresh-place" aria-label="${p.refreshLabel}">${p.refresh}</button>`;
    } else line = p.montevideo;
    return `
      <div class="layer-row place-row">
        <span class="layer-text">
          <span class="layer-name" id="place-name">${p.name}</span>
          <span class="layer-description">${p.description}</span>
        </span>
      </div>
      <div class="place-choice" role="radiogroup" aria-labelledby="place-name">${buttons}</div>
      <p class="place-status${status && status !== "searching" ? " place-error" : ""}" aria-live="polite">${line}</p>`;
  };

  /** "Instalar Astereon": a button with an arrow, not a switch. */
  const installRow = () => `
    <button class="layer-row install-row" type="button" data-action="install">
      <span class="layer-text">
        <span class="layer-name">${t.install.name}</span>
        <span class="layer-description">${t.install.description}</span>
      </span>
      <span class="install-icon">${INSTALL_ICON}</span>
    </button>`;

  function render() {
    const layers = getLayers();
    // Far from Montevideo the landscape is a flat ground (step 35): its description says so
    const flat = !hasLandscape(getPlace().location);
    const item = (id) => (id === "landscape" && flat ? { ...t.items.landscape, description: t.flatGround } : t.items[id]);
    const rows =
      LAYER_IDS.map((id) => row(`data-layer="${id}"`, layers[id], item(id)) + (id === "landscape" ? places() : "")).join("") +
      row('data-setting="night"', getNight(), t.night) +
      placeRows() +
      (installer?.available ? installRow() : "");
    panel.innerHTML = `
      <div class="card-handle" aria-hidden="true"><span></span></div>
      <header class="card-header">
        <div class="card-titles"><h2 id="layers-title">${t.title}</h2></div>
        <button class="card-close" type="button" data-action="close" aria-label="${texts.card.close}">${CLOSE_ICON}</button>
      </header>
      <div class="card-body layer-list">${rows}
        <p class="layers-credit"><a href="${t.landscapeCreditUrl}" target="_blank" rel="noopener">${t.landscapeCredit}</a></p>
        <p class="layers-credit"><a href="${t.allCreditsUrl}" target="_blank" rel="noopener">${t.allCredits}</a></p>
      </div>`;
  }

  button.addEventListener("click", () => {
    if (sheet.isOpen) {
      sheet.close();
      return;
    }
    render();
    sheet.open();
    button.setAttribute("aria-expanded", "true");
  });

  // The install offer can arrive or go away while the panel is open
  installer?.onChange(() => {
    if (sheet.isOpen) render();
  });

  panel.addEventListener("click", (event) => {
    if (event.target.closest('[data-action="install"]')) {
      installer.install();
      return;
    }
    if (event.target.closest('[data-action="refresh-place"]')) {
      onPlaceRefresh();
      return;
    }
    const target = event.target.closest("[data-layer], [data-setting], [data-place], [data-location]");
    if (!target) return;
    let selector;
    if (target.dataset.location) {
      const id = target.dataset.location;
      onPlaceChoose(id);
      selector = `[data-location="${id}"]`;
    } else if (target.dataset.place) {
      const id = target.dataset.place;
      if (id !== getLandscape()) onLandscapeChange(id);
      selector = `[data-place="${id}"]`;
    } else if (target.dataset.layer) {
      const id = target.dataset.layer;
      onChange({ ...getLayers(), [id]: !getLayers()[id] });
      selector = `[data-layer="${id}"]`;
    } else {
      onNightChange(!getNight());
      selector = '[data-setting="night"]';
    }
    render();
    panel.querySelector(selector).focus(); // keep the keyboard where it was
  });

  return {
    close: sheet.close,
    /** Draws the panel again if it is open (the GPS answered, step 35). */
    refresh() {
      if (!sheet.isOpen) return;
      const focused = document.activeElement?.closest?.("[data-location]")?.dataset.location;
      render();
      if (focused) panel.querySelector(`[data-location="${focused}"]`)?.focus();
    },
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
