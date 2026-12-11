/**
 * The events panel (step 31): what is coming in the next 3 months, seen
 * from Montevideo. Meteor showers, full and new Moons, eclipses,
 * conjunctions and the ISS's next passes, chosen by Santiago, in date order
 * and grouped by month. Tapping one shows the sky at that moment, looking
 * toward it (main.js does it).
 *
 * The button ("Eventos") sits with the search and layers buttons; the panel
 * opens at the top, like the weather's, and closes like every panel.
 * The calculations are in src/astro/skyEvents.js.
 */

import { skyEvents } from "../astro/skyEvents.js";
import { EVENT_ICONS, describeEvent, svg } from "./eventText.js";
import { createSheet } from "./sheet.js";

const CALENDAR_ICON = svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', 22);
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/**
 * @param {object} elements
 * @param {HTMLButtonElement} elements.button the "Eventos" button
 * @param {HTMLElement} elements.panel empty container for the panel
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} options.location
 * @param {() => {showers: Array, issRecord: object | null}} options.getSources the data the events come from
 * @param {(event: object) => void} options.onChoose an event was tapped
 * @returns {{close: () => void, readonly isOpen: boolean}}
 */
export function createEventsPanel({ button, panel }, { texts, location, getSources, onChoose }) {
  const t = texts.events;
  const clock = (date) => texts.formatTime(date, location.timeZone);
  const day = (date) => texts.formatDay(date, location.timeZone);
  // "diciembre de 2026" -> "Diciembre de 2026"
  const month = (date) => {
    const text = date.toLocaleDateString(texts.locale, { timeZone: location.timeZone, month: "long", year: "numeric" });
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  button.innerHTML = `${CALENDAR_ICON}<span class="fab-label">${t.button}</span>`;
  button.setAttribute("aria-label", t.button);
  button.setAttribute("aria-haspopup", "dialog");
  panel.setAttribute("aria-labelledby", "events-title");
  const sheet = createSheet(panel, {
    id: "events",
    onClose: () => button.setAttribute("aria-expanded", "false"),
  });

  // Finding everything takes a moment (about a tenth of a second): kept for an hour
  let cache = { key: "", events: [] };
  function currentEvents() {
    const now = new Date();
    const sources = getSources();
    const key = `${Math.floor(now / 3_600_000)}|${sources.showers.length}|${sources.issRecord ? 1 : 0}`;
    if (cache.key !== key) cache = { key, events: skyEvents(now, location, sources) };
    return cache.events;
  }

  function render() {
    const events = currentEvents();
    let lastMonth = "";
    const items = events
      .map((event, i) => {
        const { title, detail } = describeEvent(event, texts, location);
        const monthName = month(event.date);
        const heading = monthName !== lastMonth ? `<li class="events-month"><h3>${monthName}</h3></li>` : "";
        lastMonth = monthName;
        return `${heading}
        <li><button class="event-item" type="button" data-index="${i}">
          <span class="event-icon">${EVENT_ICONS[event.type]}</span>
          <span class="event-text">
            <span class="event-when">${day(event.date)} · ${clock(event.date)}</span>
            <span class="event-title">${title}</span>
            <span class="event-detail">${detail}</span>
          </span>
        </button></li>`;
      })
      .join("");
    panel.innerHTML = `
      <header class="weather-header">
        <div>
          <h2 id="events-title">${t.title}</h2>
          <p class="weather-subtitle">${t.subtitle}</p>
        </div>
        <button class="card-close" type="button" data-action="close" aria-label="${texts.card.close}">${CLOSE_ICON}</button>
      </header>
      <div class="weather-body">
        <ul class="events-list">${items || `<li class="weather-hint">${t.none}</li>`}</ul>
        <p class="weather-hint">${t.hint}</p>
        <p class="weather-credit">${t.sources}</p>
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
    const item = event.target.closest("[data-index]");
    if (!item) return;
    const chosen = currentEvents()[Number(item.dataset.index)];
    sheet.close();
    onChoose(chosen);
  });

  return {
    close: sheet.close,
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
