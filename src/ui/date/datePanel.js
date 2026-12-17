/**
 * The sky of a special date (step 45). Santiago chose option A of the test
 * page (the date of the time control is a button) with the contents of
 * option B ("Ese día en el cielo" and "Ese día en la historia") and a big,
 * clear button to make the pictures.
 *
 * One panel (a sheet from the bottom on phones, a card at the top right on
 * computers), with two views:
 * - "pick": day, month, year and time, with shortcuts (Hoy, Hace 100 años,
 *   Próximo eclipse) and "Ir a esa fecha".
 * - "day": what happened that day: in the sky (the Moon, the planets and the
 *   events, like "Esta noche"; tapping one shows the sky at that moment) and
 *   in the history of astronomy and spaceflight (dayHistory.js), with a
 *   "Leer más" link each; at the bottom, "Crear una imagen del cielo de ese día".
 *
 * Tapping the date opens "day" when the sky shows a date picked before, and
 * "pick" when it shows "now". It closes like every panel (sheet.js).
 */

import { compassIndex } from "../../astro/angles.js";
import { dateSky, nextEclipse } from "../../astro/dateSky.js";
import { DATE_LIMITS, clampYear, daysInMonth, shiftYears, zonedDate, zonedDayStart, zonedParts } from "./dateChoice.js";
import { historyFor } from "./dayHistory.js";
import { svg } from "../events/eventText.js";
import { placeKey } from "../placeChoice.js";
import { createSheet } from "../sheet.js";
import { skyHighlights } from "../tonight/tonightContent.js";

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
export const CAMERA_ICON = svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 22);
const HISTORY_ICONS = {
  launch: svg('<path d="M12 3c3 2.5 4.5 6 4 10l-2 3h-4l-2-3c-.5-4 1-7.5 4-10z"/><circle cx="12" cy="9.5" r="1.5"/><path d="M8.5 14l-2.5 3v2l3-1.5M15.5 14l2.5 3v2l-3-1.5M11 19l1 2.5 1-2.5"/>'),
  landing: svg('<path d="M8 4h8l1 6H7z"/><path d="M7 10l-3 8M17 10l3 8M3 18h3M18 18h3M12 10v4M3 21h18"/>'),
  discovery: svg('<path d="M4 15l9-5 2 3.5-9 5z"/><path d="M13 10l3-1.7 2 3.5-3 1.7M8 17l-1 4M9.5 16.5l2.5 4.5"/><path d="M18 3l.6 1.4L20 5l-1.4.6L18 7l-.6-1.4L16 5l1.4-.6z"/>'),
  event: svg('<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/>'),
};

/** Text from data files is shown as text, never as HTML. */
const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * @param {HTMLElement} element empty container for the panel
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} options.location
 * @param {() => {showers: Array, history: Array}} options.getSources
 * @param {() => {live: boolean, time: Date}} options.getState the moment the sky shows
 * @param {(date: Date) => void} options.onGo "Ir a esa fecha"
 * @param {(item: {date: Date, target: object | null, event: object | null}) => void} options.onChoose
 *   something of "Ese día en el cielo" was tapped
 * @param {() => void} options.onMakeImage "Crear una imagen del cielo de ese día"
 * @param {() => string} options.placeText where the sky is seen from, for the subtitle
 * @returns {{open: () => void, close: () => void, update: () => void, readonly isOpen: boolean}}
 */
export function createDatePanel(element, { texts, location, getSources, getState, onGo, onChoose, onMakeImage, placeText }) {
  const t = texts.specialDate;
  element.setAttribute("aria-labelledby", "date-title");
  const sheet = createSheet(element, { id: "date" });
  let mode = "pick";
  let pickFrom = new Date(); // the moment the fields start at
  let skyCache = { key: "", sky: null, items: [] };
  const currentTime = () => getState().time;

  function header(title, subtitle, extra = "") {
    return `
      <div class="card-handle" aria-hidden="true"><span></span></div>
      <div class="card-header">
        <div class="card-titles">
          <h2 id="date-title">${title}</h2>
          <p class="card-subtitle">${subtitle}</p>
          ${extra}
        </div>
        <button class="card-close" type="button" data-action="close" aria-label="${t.close}">${CLOSE_ICON}</button>
      </div>`;
  }

  // ---------------------------------------------------------------- pick

  function renderPick() {
    const p = zonedParts(pickFrom, location.timeZone);
    const months = t.months.map((name, i) => `<option value="${i + 1}"${i + 1 === p.month ? " selected" : ""}>${name}</option>`).join("");
    const pad = (value) => String(value).padStart(2, "0");
    element.innerHTML = `${header(t.pickTitle, t.pickHint(DATE_LIMITS.minYear, DATE_LIMITS.maxYear))}
      <div class="card-body date-body">
        <div class="date-fields">
          <label class="date-field date-field-day"><span>${t.day}</span><select data-field="day"></select></label>
          <label class="date-field date-field-month"><span>${t.month}</span><select data-field="month">${months}</select></label>
          <label class="date-field date-field-year"><span>${t.year}</span>
            <input data-field="year" type="number" inputmode="numeric" min="${DATE_LIMITS.minYear}" max="${DATE_LIMITS.maxYear}" value="${p.year}"></label>
          <label class="date-field date-field-time"><span>${t.time}</span>
            <input data-field="time" type="time" value="${pad(p.hour)}:${pad(p.minute)}"></label>
        </div>
        <p class="date-message" role="status" aria-live="polite"></p>
        <div class="date-shortcuts">
          <button type="button" class="date-shortcut" data-shortcut="today">${t.today}</button>
          <button type="button" class="date-shortcut" data-shortcut="hundred">${t.hundredYears}</button>
          <button type="button" class="date-shortcut" data-shortcut="eclipse">${t.nextEclipse}</button>
        </div>
        <button class="date-go" type="button" data-action="go">${t.go}</button>
      </div>`;
    fillDays(p.day);
  }

  const field = (name) => element.querySelector(`[data-field="${name}"]`);

  /** The day list has as many days as the month (and year) chosen. */
  function fillDays(wanted) {
    const year = clampYear(field("year").value) ?? DATE_LIMITS.minYear;
    const days = daysInMonth(year, Number(field("month").value));
    const day = Math.min(wanted, days);
    field("day").innerHTML = Array.from(
      { length: days },
      (_, i) => `<option value="${i + 1}"${i + 1 === day ? " selected" : ""}>${i + 1}</option>`,
    ).join("");
  }

  function message(text) {
    element.querySelector(".date-message").textContent = text;
  }

  /** The moment in the fields, or null (with a message) if the year is outside the limits. */
  function chosenDate() {
    const year = Number(field("year").value);
    if (!Number.isInteger(year) || year < DATE_LIMITS.minYear || year > DATE_LIMITS.maxYear) {
      message(t.badYear(DATE_LIMITS.minYear, DATE_LIMITS.maxYear));
      return null;
    }
    const [hour, minute] = (field("time").value || "21:00").split(":").map(Number);
    return zonedDate({ year, month: Number(field("month").value), day: Number(field("day").value), hour, minute }, location.timeZone);
  }

  function setFields(date) {
    pickFrom = date;
    renderPick();
  }

  function shortcut(kind) {
    if (kind === "today") setFields(new Date());
    else if (kind === "hundred") setFields(shiftYears(chosenDate() ?? pickFrom, -100, location.timeZone));
    else if (kind === "eclipse") {
      const eclipse = nextEclipse(new Date(), location);
      if (eclipse) setFields(new Date(Math.round(eclipse.date / 60_000) * 60_000));
      else message(t.noEclipse);
    }
  }

  // ---------------------------------------------------------------- day

  function daySky(date) {
    const { showers } = getSources();
    const key = [Math.round(date / 60_000), showers.length, placeKey(location)].join("|");
    if (skyCache.key !== key) {
      const sky = dateSky(date, location, { showers }, zonedDayStart(date, location.timeZone));
      skyCache = { key, sky, ...skyHighlights(sky, texts, location) };
    }
    return skyCache;
  }

  function historyRows(list, label) {
    if (list.length === 0) return "";
    const rows = list.map(({ item, note }) => {
      const year = item.date.slice(0, 4).replace(/^0+/, "");
      return `<li class="history-item">
        <span class="event-icon">${HISTORY_ICONS[item.kind] ?? HISTORY_ICONS.event}</span>
        <span class="event-text">
          <span class="event-when">${note ? `${escapeHtml(note)} · ` : ""}${year}</span>
          <span class="event-title">${escapeHtml(item.title)}</span>
          <span class="event-detail">${escapeHtml(item.text)}</span>
          <a class="history-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${t.readMore}</a>
        </span></li>`;
    });
    return `<h4 class="date-group">${label}</h4><ul class="events-list">${rows.join("")}</ul>`;
  }

  function renderDay() {
    const date = currentTime();
    const { history } = getSources();
    const { highlights } = daySky(date);
    const found = historyFor(history, date, location.timeZone);
    const p = zonedParts(date, location.timeZone);
    const plain = (list) => list.map((item) => ({ item }));
    const historyHtml =
      historyRows(plain(found.exact), t.exact) +
      historyRows(plain(found.sameDay), t.sameDay(p.day, t.months[p.month - 1])) +
      historyRows(
        found.nearby.map(({ item, days }) => ({ item, note: t.nearby(days) })),
        t.nearbyTitle,
      );
    const subtitle = t.subtitle(texts.formatTime(date, location.timeZone), placeText());
    const change = `<button class="date-change" type="button" data-action="change">${t.change}</button>`;
    element.innerHTML = `${header(t.longDate(date, location.timeZone), subtitle, change)}
      <div class="card-body date-body">
        <h3 class="date-section">${t.skyTitle}</h3>
        ${highlights}
        <h3 class="date-section">${t.historyTitle}</h3>
        ${historyHtml || `<p class="weather-hint">${t.noHistory}</p>`}
        <p class="weather-hint">${t.historySource}</p>
        <button class="date-make" type="button" data-action="make">
          <span class="date-make-icon">${CAMERA_ICON}</span>
          <span class="date-make-text"><b>${t.makeImage}</b><small>${t.makeImageHint}</small></span>
        </button>
      </div>`;
  }

  function render() {
    if (mode === "pick") renderPick();
    else renderDay();
  }

  // ---------------------------------------------------------------- events

  element.addEventListener("change", (event) => {
    const name = event.target.dataset?.field;
    if (name === "month" || name === "year") {
      message("");
      fillDays(Number(field("day").value));
    }
  });

  element.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const action = button.dataset.action;
    if (button.dataset.shortcut) {
      shortcut(button.dataset.shortcut);
    } else if (action === "go") {
      const date = chosenDate();
      if (!date) return;
      onGo(date);
      mode = "day";
      render();
      element.querySelector(".card-body").scrollTop = 0;
    } else if (action === "change") {
      pickFrom = currentTime();
      mode = "pick";
      render();
    } else if (action === "make") {
      onMakeImage();
    } else if (button.dataset.item !== undefined) {
      const chosen = skyCache.items[Number(button.dataset.item)];
      sheet.close();
      onChoose(chosen);
    }
  });

  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.matches("input")) element.querySelector("[data-action='go']")?.click();
  });

  return {
    open() {
      const state = getState();
      mode = state.live ? "pick" : "day";
      pickFrom = state.time;
      render();
      sheet.open();
      element.querySelector(mode === "pick" ? "[data-field='day']" : ".date-make")?.focus({ preventScroll: true });
    },
    close: sheet.close,
    /** Shows the new place or time if it is open on "day". */
    update() {
      if (sheet.isOpen && mode === "day") renderDay();
    },
    get isOpen() {
      return sheet.isOpen;
    },
  };
}

/** Direction words, for the pictures' captions. */
export const directionOf = (texts, azDeg) => texts.directions[compassIndex(azDeg)];
