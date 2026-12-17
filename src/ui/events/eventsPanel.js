/**
 * The events and news panel. Two tabs:
 *
 * - "Eventos" (step 31): what is coming in the next 3 months, seen from
 *   Montevideo. Meteor showers, full and new Moons, eclipses, conjunctions
 *   and the ISS's next passes, chosen by Santiago, in date order and grouped
 *   by month. Tapping one shows the sky at that moment, looking toward it
 *   (main.js does it). The calculations are in src/astro/skyEvents.js.
 * - "Novedades" (step 33): the latest news from NASA Ciencia, ESO and
 *   NOIRLab, in Spanish (src/services/news.js). Tapping one opens the full
 *   article on its site, in another tab.
 *
 * Each event also has an "add to calendar" button at its right (step 34,
 * design A1): it offers Google Calendar or an .ics file (src/ui/events/calendar.js),
 * so the phone's calendar reminds even with the app closed.
 *
 * Santiago chose to put the news here (design B) instead of a fourth round
 * button, which would not fit next to the weather summary on a phone.
 * The button ("Eventos") sits with the search and layers buttons; the panel
 * opens at the top, like the weather's, and closes like every panel. It
 * always opens on the events; the tab chosen is kept while it is open.
 */

import { skyEvents } from "../../astro/skyEvents.js";
import { calendarEntry, googleCalendarUrl, icsFile, icsFileName } from "./calendar.js";
import { EVENT_ICONS, describeEvent, svg } from "./eventText.js";
import { placeKey, placeName } from "../placeChoice.js";
import { createSheet } from "../sheet.js";

const CALENDAR_ICON = svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', 22);
const NEWS_ICON = svg(
  '<path d="M5 4h11v16H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1z"/><path d="M16 8h3a1 1 0 0 1 1 1v9a2 2 0 0 1-4 0"/><path d="M7.5 8h5M7.5 11.5h5M7.5 15h3"/>',
  22,
);
const CALENDAR_ADD_ICON = svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M12 13v5M9.5 15.5h5"/>');
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/** News text comes from other sites: never trusted as HTML. */
const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const TABS = ["events", "news"];

/**
 * @param {object} elements
 * @param {HTMLButtonElement} elements.button the "Eventos" button
 * @param {HTMLElement} elements.panel empty container for the panel
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} options.location
 * @param {() => {showers: Array, issRecord: object | null}} options.getSources the data the events come from
 * @param {() => Array | null} options.getNews the news (src/services/news.js), null while loading
 * @param {(event: object) => void} options.onChoose an event was tapped
 * @returns {{close: () => void, refresh: () => void, readonly isOpen: boolean}}
 */
export function createEventsPanel({ button, panel }, { texts, location, getSources, getNews, onChoose }) {
  const t = texts.events;
  const n = texts.news;
  const c = texts.calendar;
  const appUrl = new URL(import.meta.env.BASE_URL, window.location.origin).href;
  const entryFor = (index) => calendarEntry(currentEvents()[index], texts, location, appUrl);
  let tab = "events";
  const clock = (date) => texts.formatTime(date, location.timeZone);
  const day = (date) => texts.formatDay(date, location.timeZone);
  // "diciembre de 2026" -> "Diciembre de 2026"
  const month = (date) => {
    const text = date.toLocaleDateString(texts.locale, { timeZone: location.timeZone, month: "long", year: "numeric" });
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  button.innerHTML = `${CALENDAR_ICON}<span class="fab-label">${t.button}</span>`;
  button.setAttribute("aria-label", t.buttonLabel);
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
    // The place can change (step 35): it is part of the key, and the object is read each time
    const key = `${Math.floor(now / 3_600_000)}|${sources.showers.length}|${sources.issRecord ? 1 : 0}|${placeKey(location)}`;
    if (cache.key !== key) cache = { key, events: skyEvents(now, location, sources) };
    return cache.events;
  }

  function eventsBody() {
    const events = currentEvents();
    let lastMonth = "";
    const items = events
      .map((event, i) => {
        const { title, detail } = describeEvent(event, texts, location);
        const monthName = month(event.date);
        const heading = monthName !== lastMonth ? `<li class="events-month"><h3>${monthName}</h3></li>` : "";
        lastMonth = monthName;
        return `${heading}
        <li class="event-row"><button class="event-item" type="button" data-index="${i}">
          <span class="event-icon">${EVENT_ICONS[event.type]}</span>
          <span class="event-text">
            <span class="event-when">${day(event.date)} · ${clock(event.date)}</span>
            <span class="event-title">${title}</span>
            <span class="event-detail">${detail}</span>
          </span>
        </button>
        <button class="event-calendar" type="button" data-calendar="${i}" aria-expanded="false"
          aria-controls="event-calendar-${i}" aria-label="${c.add(title)}">${CALENDAR_ADD_ICON}</button>
        <div class="event-calendar-menu" id="event-calendar-${i}" hidden>
          <a class="calendar-option" data-google="${i}" href="#" target="_blank" rel="noopener">${c.google}<span class="visually-hidden"> ${texts.card.newTab}</span></a>
          <button class="calendar-option" type="button" data-ics="${i}">${c.ics}</button>
          <p class="calendar-note">${c.note(c.alarms[event.type] ?? null)}</p>
        </div></li>`;
      })
      .join("");
    return `
      <ul class="events-list">${items || `<li class="weather-hint">${t.none}</li>`}</ul>
      <p class="weather-hint">${t.hint}</p>
      <p class="weather-credit">${t.sources}</p>`;
  }

  function newsBody() {
    const news = getNews();
    if (!news) return `<p class="weather-hint">${n.loading}</p>`;
    if (news.length === 0) return `<p class="weather-hint">${n.none}</p>`;
    const thisYear = new Date().getFullYear();
    const items = news
      .map((item) => {
        const picture = item.image
          ? `<img class="news-image" src="${escapeHtml(item.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
          : `<span class="news-image news-no-image">${NEWS_ICON}</span>`;
        const date = texts.formatDate(item.date, location.timeZone, item.date.getFullYear() !== thisYear);
        return `<li><a class="news-item" href="${escapeHtml(item.url)}" target="_blank" rel="noopener">
          ${picture}
          <span class="event-text">
            <span class="event-when">${escapeHtml(item.source)} · ${date}</span>
            <span class="event-title">${escapeHtml(item.title)}</span>
            <span class="news-summary">${escapeHtml(item.summary)}</span>
            <span class="visually-hidden"> ${texts.card.newTab}</span>
          </span>
        </a></li>`;
      })
      .join("");
    return `
      <ul class="events-list news-list">${items}</ul>
      <p class="weather-hint">${n.hint}</p>
      <p class="weather-credit">${n.sources}</p>`;
  }

  function render() {
    const tabButtons = TABS.map(
      (name) =>
        `<button class="events-tab" type="button" role="tab" id="events-tab-${name}" data-tab="${name}"
          aria-selected="${tab === name}" aria-controls="events-tab-body" tabindex="${tab === name ? 0 : -1}">${t.tabs[name]}</button>`,
    ).join("");
    panel.innerHTML = `
      <header class="weather-header">
        <div>
          <h2 id="events-title">${t.title}</h2>
          <p class="weather-subtitle">${tab === "events" ? t.subtitle(placeName(texts, location)) : n.subtitle}</p>
        </div>
        <button class="card-close" type="button" data-action="close" aria-label="${texts.card.close}">${CLOSE_ICON}</button>
      </header>
      <div class="events-tabs" role="tablist" aria-label="${t.title}">${tabButtons}</div>
      <div class="weather-body" id="events-tab-body" role="tabpanel" aria-labelledby="events-tab-${tab}">
        ${tab === "events" ? eventsBody() : newsBody()}
      </div>`;
  }

  function showTab(name, focus = false) {
    tab = name;
    render();
    if (focus) panel.querySelector(`[data-tab="${name}"]`).focus();
  }

  button.addEventListener("click", () => {
    if (sheet.isOpen) {
      sheet.close();
      return;
    }
    tab = "events";
    render();
    sheet.open();
    button.setAttribute("aria-expanded", "true");
  });

  panel.addEventListener("click", (event) => {
    // Calendar (step 34): the button opens its two choices under the event
    const calendarButton = event.target.closest("[data-calendar]");
    if (calendarButton) {
      toggleCalendarMenu(calendarButton);
      return;
    }
    const google = event.target.closest("[data-google]");
    if (google) {
      // The link is filled in when tapped (the browser then follows it)
      google.href = googleCalendarUrl(entryFor(Number(google.dataset.google)), location.timeZone);
      return;
    }
    const ics = event.target.closest("[data-ics]");
    if (ics) {
      downloadIcs(entryFor(Number(ics.dataset.ics)));
      return;
    }
    const tabButton = event.target.closest("[data-tab]");
    if (tabButton) {
      if (tabButton.dataset.tab !== tab) showTab(tabButton.dataset.tab);
      return;
    }
    const item = event.target.closest("[data-index]");
    if (!item) return;
    const chosen = currentEvents()[Number(item.dataset.index)];
    sheet.close();
    onChoose(chosen);
  });

  /** Opens the calendar choices under an event, closing any other ones. */
  function toggleCalendarMenu(button) {
    const menu = panel.querySelector(`#${button.getAttribute("aria-controls")}`);
    const opening = menu.hidden;
    for (const other of panel.querySelectorAll(".event-calendar-menu:not([hidden])")) {
      other.hidden = true;
      panel.querySelector(`[aria-controls="${other.id}"]`).setAttribute("aria-expanded", "false");
    }
    menu.hidden = !opening;
    button.setAttribute("aria-expanded", String(opening));
  }

  /** Saves the .ics file: the phone offers to open it with its calendar. */
  function downloadIcs(entry) {
    const blob = new Blob([icsFile(entry)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = icsFileName(entry);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  // Tabs with the keyboard: the arrows move from one to the other
  panel.addEventListener("keydown", (event) => {
    if (!event.target.closest("[data-tab]") || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    showTab(TABS[(TABS.indexOf(tab) + 1) % TABS.length], true);
  });

  // A news picture that does not load (no internet, or gone): the icon instead
  panel.addEventListener(
    "error",
    (event) => {
      if (!event.target.matches?.("img.news-image")) return;
      const icon = document.createElement("span");
      icon.className = "news-image news-no-image";
      icon.innerHTML = NEWS_ICON;
      event.target.replaceWith(icon);
    },
    true,
  );

  return {
    close: sheet.close,
    /** Draws the panel again if it is open (the news arrived). */
    refresh() {
      if (sheet.isOpen) render();
    },
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
