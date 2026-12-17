/**
 * The search button and panel (step 25). The panel opens at the top of the
 * screen, so the phone's keyboard never covers the text field or the
 * results. Choosing a result closes it and the view flies to the object
 * (main.js does the flying).
 *
 * It closes like the other panels (sheet.js): X, Escape, the back button,
 * or tapping the sky.
 */

import { createSheet } from "../sheet.js";
import { searchObjects } from "./search.js";

const SEARCH_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/** Text from the user, made safe to put inside HTML. */
const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * @param {object} elements
 * @param {HTMLButtonElement} elements.button the button that opens the panel
 * @param {HTMLElement} elements.panel empty container for the panel
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {() => Array} options.getIndex the search index (empty until the stars load)
 * @param {(entry: object) => {altDeg: number, azDeg: number}} options.whereIs position at the time shown
 * @param {(entry: object) => void} options.onChoose a result was chosen
 * @returns {{close: () => void, readonly isOpen: boolean}}
 */
export function createSearchPanel({ button, panel }, { texts, getIndex, whereIs, onChoose }) {
  const t = texts.search;
  button.innerHTML = `${SEARCH_ICON}<span class="fab-label">${t.button}</span>`;
  button.setAttribute("aria-label", t.button);
  button.setAttribute("aria-haspopup", "dialog");
  panel.setAttribute("aria-label", t.title);
  panel.innerHTML = `
    <div class="search-field">
      <input class="search-input" type="search" enterkeyhint="search" autocomplete="off"
        spellcheck="false" placeholder="${t.placeholder}" aria-label="${t.title}" aria-controls="search-results" />
      <button class="card-close" type="button" data-action="close" aria-label="${texts.card.close}">${CLOSE_ICON}</button>
    </div>
    <ul id="search-results" class="search-results" aria-label="${t.results}"></ul>`;
  const input = panel.querySelector(".search-input");
  const list = panel.querySelector(".search-results");
  let results = [];
  let chosen = null; // passed on once the panel has closed

  const sheet = createSheet(panel, {
    id: "search",
    onClose() {
      button.setAttribute("aria-expanded", "false");
      // Closing goes back in the browser history, which finishes a moment
      // later: only then can the card open its own history step
      if (chosen) onChoose(chosen);
      chosen = null;
    },
  });

  function subtitle(entry) {
    if (entry.kind === "body") return texts.card.bodyTypes[entry.id];
    if (entry.kind === "constellation") return t.constellation;
    if (entry.kind === "deepsky") return texts.card.deepSkyTypes[entry.object.type];
    if (entry.kind === "satellite") return texts.card.satelliteTypes[entry.id];
    const constellation = texts.constellations[entry.star.constellation];
    return constellation ? t.starIn(constellation) : t.star;
  }

  function render() {
    results = searchObjects(getIndex(), input.value);
    if (results.length === 0 && input.value.trim()) {
      list.innerHTML = `<li class="search-empty">${t.noResults(escapeHtml(input.value.trim()))}</li>`;
      return;
    }
    list.innerHTML = results
      .map((entry, i) => {
        const { altDeg } = whereIs(entry);
        const where = altDeg >= 0 ? t.altitude(Math.round(altDeg)) : t.belowHorizon;
        return `
        <li><button class="search-result${altDeg < 0 ? " below" : ""}" type="button" data-index="${i}">
          <span class="search-names">
            <span class="search-name">${entry.name}</span>
            <span class="search-subtitle">${subtitle(entry)}</span>
          </span>
          <span class="search-where">${where}</span>
        </button></li>`;
      })
      .join("");
  }

  function choose(entry) {
    if (!entry) return;
    input.blur(); // hides the phone's keyboard
    chosen = entry;
    sheet.close();
  }

  button.addEventListener("click", () => {
    if (sheet.isOpen) {
      sheet.close();
      return;
    }
    input.value = "";
    render();
    sheet.open();
    button.setAttribute("aria-expanded", "true");
    input.focus();
  });

  input.addEventListener("input", render);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") choose(results[0]);
  });
  list.addEventListener("click", (event) => {
    const target = event.target.closest("[data-index]");
    if (target) choose(results[Number(target.dataset.index)]);
  });

  return {
    close: sheet.close,
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
