/**
 * Guided tours: the "Recorridos" button, at the bottom left
 * (across from "Apuntar"), and the list of tours. On phones the list slides
 * up from the bottom, like the layers panel; on computers it is a card at
 * the top right.
 *
 * The list has the season's tour first, big ("El cielo de diciembre"), and
 * then the themes. A tour with less than two stops at that moment is
 * shown greyed out with "Ahora no se ve ninguno".
 */

import { createSheet } from "../sheet.js";

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

const svg = (paths, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

/** A winding route between two points: the tours' button. */
export const tourIcon = (size = 20) =>
  svg(
    '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h6a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h6"/>',
    size,
  );

/** One line icon per tour, in the style of the layers buttons. */
const ICONS = {
  season: svg(
    '<path d="M12 3l1.8 4.6 4.9.3-3.8 3.1 1.2 4.8L12 13.2 7.9 15.8l1.2-4.8-3.8-3.1 4.9-.3z"/><path d="M5 20h14"/>',
    22,
  ),
  planets: svg(
    '<circle cx="12" cy="12" r="4.5"/><path d="M3.5 14.5c-1 1.8 1.6 3 5.6 2.2 4.5-.9 9.4-3.6 11-6.2 1-1.7-.4-2.8-3.3-2.6"/>',
  ),
  brightest: svg('<path d="M12 4v16M4 12h16M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  nearest: svg(
    '<circle cx="5" cy="12" r="2"/><circle cx="18" cy="12" r="3"/><path d="M8.5 12h5" stroke-dasharray="2 2"/>',
  ),
  deepsky: svg(
    '<ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-25 12 12)"/><circle cx="12" cy="12" r="1.5"/>',
  ),
  colors: svg('<circle cx="7" cy="9" r="3"/><circle cx="17" cy="9" r="3"/><circle cx="12" cy="17" r="3"/>'),
  pole: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7l2.5 5L12 17l-2.5-5z"/>'),
};

/**
 * @param {{button: HTMLButtonElement, panel: HTMLElement}} elements
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {() => {tours: Array, summaries: Map, groupPlace: string, momentLine: string | null}} options.getList
 *   the tours at their moment, each one's name and line (tourSummary), where they are seen from
 *   and, when the tours show another time, which one
 * @param {(id: string) => void} options.onStart
 */
export function createToursPanel({ button, panel }, { texts, getList, onStart }) {
  const t = texts.tours;
  button.innerHTML = `${tourIcon(22)}<span>${t.button}</span>`;
  button.setAttribute("aria-label", t.buttonLabel);
  button.setAttribute("aria-haspopup", "dialog");
  panel.setAttribute("aria-labelledby", "tours-title");

  const sheet = createSheet(panel, {
    id: "tours",
    onClose: () => button.setAttribute("aria-expanded", "false"),
  });

  const item = (tour, summary, big = false) => {
    const off = tour.stops.length < 2;
    return `
      <li><button class="tour-item${big ? " tour-item-big" : ""}" type="button" data-tour="${tour.id}"${off ? " disabled" : ""}>
        <span class="tour-item-icon">${ICONS[tour.id]}</span>
        <span class="tour-item-text"><b>${summary.name}</b><small>${summary.description}</small></span>
        <span class="tour-item-count">${summary.count}</span>
      </button></li>`;
  };

  function render() {
    const { tours, summaries, groupPlace, momentLine } = getList();
    const [season, ...themes] = tours;
    panel.innerHTML = `
      <div class="card-handle" aria-hidden="true"><span></span></div>
      <header class="card-header">
        <div class="card-titles"><h2 id="tours-title">${t.title}</h2></div>
        <button class="card-close" type="button" data-action="close" aria-label="${texts.card.close}">${CLOSE_ICON}</button>
      </header>
      <div class="card-body tour-list">
        <p class="tour-intro">${t.intro}${momentLine ? ` ${momentLine}` : ""}</p>
        <h3 class="layers-group">${t.seasonGroup(groupPlace)}</h3>
        <ul>${item(season, summaries.get(season.id), true)}</ul>
        <h3 class="layers-group">${t.themesGroup}</h3>
        <ul>${themes.map((tour) => item(tour, summaries.get(tour.id))).join("")}</ul>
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

  panel.addEventListener("click", (event) => {
    const id = event.target.closest("[data-tour]")?.dataset.tour;
    if (id) onStart(id);
  });

  return {
    close: sheet.close,
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
