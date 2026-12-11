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

import { compassIndex } from "../astro/angles.js";
import { skyEvents } from "../astro/skyEvents.js";
import { createSheet } from "./sheet.js";

const svg = (path, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const CALENDAR_ICON = svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', 22);
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/** One small drawing per kind of event. */
const ICONS = {
  meteors: svg('<path d="M4 4l9 9M9 3l8 8M3 9l8 8"/><circle cx="17" cy="17" r="3"/>'),
  moonPhase: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  solarEclipse: svg('<circle cx="12" cy="12" r="7"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/><circle cx="14" cy="11" r="5.5" fill="currentColor" stroke="none" opacity=".55"/>'),
  lunarEclipse: svg('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16" fill="currentColor" stroke="none" opacity=".55"/>'),
  conjunction: svg('<circle cx="8" cy="12" r="4"/><circle cx="17" cy="11" r="2.5"/>'),
  issPass: svg('<rect x="10" y="9" width="4" height="6" rx="1"/><rect x="3" y="10" width="5" height="4"/><rect x="16" y="10" width="5" height="4"/><path d="M8 12h2M14 12h2"/>'),
};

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
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const direction = (azDeg) => texts.directions[compassIndex(azDeg)];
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

  /** Title and one line of detail for an event. */
  function describe(event) {
    switch (event.type) {
      case "meteors": {
        const name = texts.pick(event.shower.name);
        const radiant = t.radiant(number(Math.round(event.radiantMaxAltDeg)));
        const rate = event.ratePerHour === null ? t.variable : t.rate(number(event.ratePerHour));
        const moon = event.moonUp && event.moonLitPct >= 50 ? t.moonBright(number(event.moonLitPct)) : t.moonDark;
        return { title: t.meteors(name), detail: `${rate} · ${radiant} · ${moon}` };
      }
      case "moonPhase":
        return event.phase === "full"
          ? { title: t.fullMoon, detail: t.fullMoonDetail }
          : { title: t.newMoon, detail: t.newMoonDetail };
      case "solarEclipse":
        return {
          title: t.solarEclipse(t.solarKinds[event.kind]),
          detail: t.solarEclipseDetail(clock(event.begin), clock(event.end), number(Math.round(event.obscuration * 100))),
        };
      case "lunarEclipse":
        return {
          title: t.lunarEclipse(t.lunarKinds[event.kind]),
          detail: t.lunarEclipseDetail(clock(event.begin), clock(event.end), event.kind === "penumbral"),
        };
      case "conjunction":
        return {
          title: t.conjunction(t.bodyNames[event.bodies[0]], t.bodyNames[event.bodies[1]]),
          detail: t.conjunctionDetail(number(event.sepDeg, 1), direction(event.azDeg), number(Math.round(event.altDeg))),
        };
      case "issPass": {
        const { start, end, highest } = event.pass.visible;
        return {
          title: t.issPass,
          detail: t.issPassDetail(clock(start.date), clock(end.date), number(Math.round(highest.altDeg)), direction(highest.azDeg)),
        };
      }
      default:
        return { title: "", detail: "" };
    }
  }

  function render() {
    const events = currentEvents();
    let lastMonth = "";
    const items = events
      .map((event, i) => {
        const { title, detail } = describe(event);
        const monthName = month(event.date);
        const heading = monthName !== lastMonth ? `<li class="events-month"><h3>${monthName}</h3></li>` : "";
        lastMonth = monthName;
        return `${heading}
        <li><button class="event-item" type="button" data-index="${i}">
          <span class="event-icon">${ICONS[event.type]}</span>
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
