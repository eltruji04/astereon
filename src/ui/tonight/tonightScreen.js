/**
 * "Tonight in 30 seconds": a
 * welcome screen over the whole sky, with big letters, that opens by
 * itself the first time the app is opened each night. It shows the
 * night's note (clouds, Moon and dark hours), three short facts, the
 * clouds hour by hour and what is worth seeing; "Ver el cielo" closes it.
 *
 * It opens again by tapping the weather summary (top left); from here, a
 * link opens the night hour by hour (weatherPanel.js). It
 * closes like every panel (sheet.js): the button, Escape or "back".
 * Tapping something in the list shows the sky at that moment, looking
 * toward it (main.js does it).
 */

import { nightAround } from "../../astro/events.js";
import { tonightSky } from "../../astro/tonightSky.js";
import { nightNote } from "./nightNote.js";
import { placeKey } from "../placeChoice.js";
import { createSheet } from "../sheet.js";
import { tonightContent } from "./tonightContent.js";

/**
 * @param {HTMLElement} element empty container for the screen
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} options.location
 * @param {() => {forecast: object | null, showers: Array, issRecord: object | null}} options.getSources
 * @param {() => Date} options.getTime the moment the sky shows: its night is the one summed up
 * @param {(item: {date: Date, target: object | null, event: object | null}) => void} options.onChoose
 *   something of the list was tapped
 * @param {() => void} options.onShowHours the link to the night hour by hour was tapped
 * @param {() => void} [options.onClose] it closed, however it closed
 * @returns {{open: () => void, update: () => void, close: () => void, readonly isOpen: boolean}}
 */
export function createTonightScreen(
  element,
  { texts, location, getSources, getTime, onChoose, onShowHours, onClose = () => {} },
) {
  const t = texts.tonight;
  element.setAttribute("aria-labelledby", "tonight-verdict");
  element.setAttribute("aria-modal", "true");
  const sheet = createSheet(element, { id: "tonight", onClose });

  // Working everything out takes a few hundredths of a second: kept while nothing changes
  let cache = { key: "", content: null };
  function content() {
    const { forecast, showers, issRecord } = getSources();
    const time = getTime();
    const night = nightAround(time, location);
    const key = [
      Math.round(night.sunset / 3_600_000),
      forecast?.fetchedAt.getTime(),
      showers.length,
      issRecord ? 1 : 0,
      placeKey(location),
    ].join("|");
    if (cache.key !== key) {
      const sky = tonightSky(time, location, { showers, issRecord });
      const note = nightNote(sky, forecast);
      // The same night, computed from two moments, can differ by a fraction of a second
      const isTonight = Math.abs(night.sunset - nightAround(new Date(), location).sunset) < 3_600_000;
      cache = { key, content: tonightContent({ sky, note, forecast, isTonight }, texts, location) };
    }
    return cache.content;
  }

  function render() {
    const c = content();
    element.innerHTML = `
      <div class="tonight-inner">
        <p class="tonight-kicker">${c.title}</p>
        <h2 class="tonight-verdict" id="tonight-verdict"><span class="tonight-dot" data-level="${c.level ?? ""}"></span>${c.verdict}</h2>
        <p class="tonight-note">${c.note}</p>
        ${c.best ? `<p class="tonight-best">${c.best}</p>` : ""}
        ${c.facts}
        ${c.clouds}
        <button class="tonight-link" type="button" data-action="hours">${t.seeHours}</button>
        <h3 class="tonight-section-title">${t.highlightsTitle}</h3>
        ${c.highlights}
        <p class="weather-hint">${t.hint}</p>
        <button class="tonight-go" type="button" data-action="close">${t.seeSky}</button>
      </div>`;
  }

  element.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='hours']")) {
      onShowHours();
      return;
    }
    const item = event.target.closest("[data-item]");
    if (!item) return;
    const chosen = content().items[Number(item.dataset.item)];
    sheet.close();
    onChoose(chosen);
  });

  return {
    open() {
      render();
      sheet.open();
      element.scrollTop = 0;
      element.querySelector(".tonight-go").focus({ preventScroll: true });
    },
    /** Shows new data (the forecast or the time changed) if it is open. */
    update() {
      if (sheet.isOpen) render();
    },
    close: sheet.close,
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
