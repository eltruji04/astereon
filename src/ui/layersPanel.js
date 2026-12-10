/**
 * The layers button and panel. Design "B" chosen in step 18: a list with
 * one switch per layer and a short description under each name.
 * On phones the panel slides up from the bottom, like the object card;
 * on computers it opens below the button.
 */

import { LAYER_IDS } from "./layers.js";
import { createSheet } from "./sheet.js";

const LAYERS_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/></svg>';
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/**
 * @param {object} elements
 * @param {HTMLButtonElement} elements.button the button that opens the panel
 * @param {HTMLElement} elements.panel empty container for the panel
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {() => object} options.getLayers the layers shown now
 * @param {(layers: object) => void} options.onChange a switch was flipped
 * @returns {{close: () => void, readonly isOpen: boolean}}
 */
export function createLayersPanel({ button, panel }, { texts, getLayers, onChange }) {
  const t = texts.layers;
  button.innerHTML = `${LAYERS_ICON}<span class="fab-label">${t.button}</span>`;
  button.setAttribute("aria-label", t.button);
  button.setAttribute("aria-haspopup", "dialog");
  panel.setAttribute("aria-labelledby", "layers-title");

  const sheet = createSheet(panel, {
    id: "layers",
    onClose: () => button.setAttribute("aria-expanded", "false"),
  });

  function render() {
    const layers = getLayers();
    const rows = LAYER_IDS.map((id) => {
      const on = layers[id];
      return `
        <button class="layer-row" type="button" role="switch" aria-checked="${on}" data-layer="${id}">
          <span class="layer-text">
            <span class="layer-name">${t.items[id].name}</span>
            <span class="layer-description">${t.items[id].description}</span>
          </span>
          <span class="switch" aria-hidden="true"><span></span></span>
        </button>`;
    }).join("");
    panel.innerHTML = `
      <div class="card-handle" aria-hidden="true"><span></span></div>
      <header class="card-header">
        <div class="card-titles"><h2 id="layers-title">${t.title}</h2></div>
        <button class="card-close" type="button" data-action="close" aria-label="${texts.card.close}">${CLOSE_ICON}</button>
      </header>
      <div class="card-body layer-list">${rows}</div>`;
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

  panel.addEventListener("click", (event) => {
    const row = event.target.closest("[data-layer]");
    if (!row) return;
    const id = row.dataset.layer;
    onChange({ ...getLayers(), [id]: !getLayers()[id] });
    render();
    panel.querySelector(`[data-layer="${id}"]`).focus(); // keep the keyboard where it was
  });

  return {
    close: sheet.close,
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
