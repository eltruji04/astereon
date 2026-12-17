/**
 * The weather (step 30), as Santiago chose it: a small summary at the top
 * left (clouds, chance of rain and temperature for the hour the sky shows)
 * and a panel with the night hour by hour. Since step 32, tapping the
 * summary opens "Tonight in 30 seconds" (tonightScreen.js), and the panel
 * opens from a link there. The panel opens at the top, like the search,
 * and closes like every panel (sheet.js). Tapping an hour of the table
 * shows the sky at that hour.
 *
 * Open-Meteo asks for a link to it wherever its data are shown: it is at the
 * bottom of the panel (the summary only repeats one line of the panel).
 */

import { nightAround } from "../../astro/events.js";
import { hourAt, nightHours } from "../../services/weather.js";
import { createSheet } from "../sheet.js";

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const svg = (path) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
export const ICONS = {
  cloud: svg('<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.6 1.5A3.3 3.3 0 0 0 7 18z"/>'),
  rain: svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'),
  temp: svg('<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z"/>'),
  moon: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
};

/**
 * @param {object} elements
 * @param {HTMLButtonElement} elements.chip the summary button (top left)
 * @param {HTMLElement} elements.panel empty container for the panel
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} options.location
 * @param {() => object | null | undefined} options.getForecast from loadWeather(): undefined
 *   until it answers, null if there is no forecast at all (no internet the first time)
 * @param {() => Date} options.getTime the moment the sky shows
 * @param {(date: Date) => void} options.onPickTime an hour of the table was tapped
 * @param {() => void} options.onChip the summary was tapped
 * @returns {{open: () => void, update: () => void, close: () => void, readonly isOpen: boolean}}
 */
export function createWeatherPanel({ chip, panel }, { texts, location, getForecast, getTime, onPickTime, onChip }) {
  const t = texts.weather;
  const clock = (date) => texts.formatTime(date, location.timeZone);
  const day = (date) => texts.formatDay(date, location.timeZone);
  const percent = (value) => (value === null ? "–" : t.percent(texts.formatNumber(value, 0)));
  const degrees = (value) => (value === null ? "–" : t.degrees(texts.formatNumber(Math.round(value), 0)));
  const plain = (value) => (value === null ? "–" : texts.formatNumber(Math.round(value), 0));

  chip.setAttribute("aria-haspopup", "dialog");
  panel.setAttribute("aria-labelledby", "weather-title");
  const sheet = createSheet(panel, {
    id: "weather",
    onClose: () => chip.setAttribute("aria-expanded", "false"),
  });

  function renderChip() {
    const forecast = getForecast();
    chip.hidden = forecast === undefined;
    if (forecast === undefined) return;
    if (forecast === null) {
      // No forecast at all: the summary still opens tonight's screen
      chip.innerHTML = `${ICONS.moon}<span>${texts.tonight.button}</span>`;
      chip.setAttribute("aria-label", texts.tonight.button);
      return;
    }
    const hour = hourAt(forecast, getTime());
    if (!hour) {
      chip.innerHTML = `${ICONS.cloud}<span>${t.noForecast}</span>`;
      chip.setAttribute("aria-label", t.noForecastLabel);
      return;
    }
    chip.innerHTML =
      `<span>${ICONS.cloud}${percent(hour.cloudPct)}</span>` +
      `<span>${ICONS.rain}${percent(hour.rainPct)}</span>` +
      `<span>${ICONS.temp}${degrees(hour.tempC)}</span>`;
    chip.setAttribute("aria-label", t.chipLabel(clock(hour.time), percent(hour.cloudPct), percent(hour.rainPct), degrees(hour.tempC)));
  }

  function renderPanel() {
    const forecast = getForecast();
    const time = getTime();
    const night = nightAround(time, location);
    const hours = nightHours(forecast, night);
    const current = hourAt(forecast, time);
    const rows = hours
      .map((hour) => {
        const cloud = hour.cloudPct ?? 0;
        const isCurrent = current && hour.time.getTime() === current.time.getTime();
        return `
        <tr${isCurrent ? ' class="is-current" aria-current="time"' : ""}>
          <th scope="row"><button type="button" data-time="${hour.time.getTime()}" aria-label="${t.pickHour(clock(hour.time))}">${clock(hour.time)}</button></th>
          <td><span class="cloud-bar" aria-hidden="true"><span style="width:${cloud}%"></span></span>${percent(hour.cloudPct)}</td>
          <td>${percent(hour.rainPct)}</td>
          <td>${degrees(hour.tempC)}</td>
          <td>${plain(hour.windKmh)}</td>
        </tr>`;
      })
      .join("");
    const body = hours.length
      ? `<table class="weather-table">
          <thead><tr><th scope="col">${t.columns.hour}</th><th scope="col">${t.columns.cloud}</th><th scope="col">${t.columns.rain}</th><th scope="col">${t.columns.temp}</th><th scope="col">${t.columns.wind}</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <p class="weather-hint">${t.pickHint}</p>`
      : `<p class="weather-hint">${t.noForecastLong}</p>`;
    panel.innerHTML = `
      <header class="weather-header">
        <div>
          <h2 id="weather-title">${t.title(day(night.sunset))}</h2>
          ${forecast ? `<p class="weather-subtitle">${t.subtitle(texts.place.forecastFor[location.id ?? "montevideo"], day(forecast.fetchedAt), clock(forecast.fetchedAt))}</p>` : ""}
        </div>
        <button class="card-close" type="button" data-action="close" aria-label="${texts.card.close}">${CLOSE_ICON}</button>
      </header>
      <div class="weather-body">${body}
        <p class="weather-credit"><a href="${t.creditUrl}" target="_blank" rel="noopener">${t.credit}</a> ·
          <a href="${t.licenseUrl}" target="_blank" rel="noopener">${t.license}</a></p>
      </div>`;
  }

  chip.addEventListener("click", () => {
    if (sheet.isOpen) {
      sheet.close();
      return;
    }
    onChip();
  });

  panel.addEventListener("click", (event) => {
    const button = event.target.closest("[data-time]");
    if (!button) return;
    sheet.close();
    onPickTime(new Date(Number(button.dataset.time)));
  });

  return {
    /** Opens the night hour by hour. */
    open() {
      renderPanel();
      sheet.open();
      chip.setAttribute("aria-expanded", "true");
    },
    /** Shows the hour the sky shows now (call it when the time or the forecast changes). */
    update() {
      renderChip();
      if (sheet.isOpen) renderPanel();
    },
    close: sheet.close,
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
