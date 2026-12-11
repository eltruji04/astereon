/**
 * The layers button and panel. Design "B" chosen in step 18: a list with
 * one switch per layer and a short description under each name.
 * On phones the panel slides up from the bottom, like the object card;
 * on computers it opens below the button.
 * Since step 19 it also holds the red night mode switch, below the layers
 * (design "B" of step 19), and since step 28 two buttons under "Paisaje"
 * to choose the place: Parque Rodó or Pocitos. Since step 29, a last row
 * "Instalar Astereon" when the browser can install the app.
 */

import { LANDSCAPE_IDS } from "./landscapeChoice.js";
import { LAYER_IDS } from "./layers.js";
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
 * @returns {{close: () => void, readonly isOpen: boolean}}
 */
export function createLayersPanel(
  { button, panel },
  { texts, getLayers, onChange, getLandscape, onLandscapeChange, installer, getNight, onNightChange },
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
    const chosen = getLandscape();
    const buttons = LANDSCAPE_IDS.map(
      (id) =>
        `<button class="place-option" type="button" role="radio" aria-checked="${id === chosen}" data-place="${id}">${t.places[id]}</button>`,
    ).join("");
    return `<div class="place-choice" role="radiogroup" aria-label="${t.placesLabel}">${buttons}</div>`;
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
    const rows =
      LAYER_IDS.map((id) => row(`data-layer="${id}"`, layers[id], t.items[id]) + (id === "landscape" ? places() : "")).join(
        "",
      ) +
      row('data-setting="night"', getNight(), t.night) +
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
    const target = event.target.closest("[data-layer], [data-setting], [data-place]");
    if (!target) return;
    let selector;
    if (target.dataset.place) {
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
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
